import {
  GAME_CONFIG,
  MAX_HURTBOX_EXTENT,
  WeaponType,
  clampToMap,
  capsuleGap,
  circleOverlapsCapsule,
  closestPointOnCapsuleSpine,
  getHurtbox,
  playerWeaponLevel,
  pointCapsuleGap,
  rayHitsCapsule,
  weaponConeRad,
  weaponMuzzleWorld,
  weaponStats,
  zombieCapsuleAxis,
  zombieHalfLen,
  zombieQueryExtent,
  zombieRadius,
  playerHalfLen,
  playerRadius,
  firstMapObstacleHit,
  mapSegmentBlocked,
  mechDamage,
  type ShotEvent,
  type SwordSwingEvent,
} from "@gunsmash/shared";
import type { GameState } from "../state/GameState.js";
import type { Player } from "../state/Player.js";
import type { StoredInput } from "../types/inputBuffer.js";
import { separateFromBuildings } from "./collision.js";
import type { SpatialHash } from "./spatialHash.js";
import type { BuildingContext } from "./buildings.js";
import type { RegenContext } from "./regen.js";
import { consumeSpecialShot } from "./consumables.js";
import { playerCanAct } from "./death.js";
import { markPlayerDamaged } from "./regen.js";
import { destroyZombie, type SpecialZombieEvents, type ZombieKillCtx } from "./zombieSpecial.js";
import { damageTank, type TankContext } from "./tanks.js";

const PLAYER_HIT_RADIUS = GAME_CONFIG.PLAYER.HIT_RADIUS;

type AimHit = {
  kind: "zombie" | "player" | "tank";
  id: string;
  x: number;
  y: number;
};

const DT = 1 / GAME_CONFIG.WORLD.TICK_RATE;

export function resolveHitscan(
  state: GameState,
  inputs: Map<string, StoredInput>,
  cooldowns: Map<string, number>,
  hash: SpatialHash,
  special: SpecialZombieEvents,
  buildings: BuildingContext,
  godMode: Set<string>,
  regen: RegenContext,
  pendingShots: Set<string>,
  lastHitBy: Map<string, string>,
  lastHitWeapon: Map<string, string>,
  tanks: TankContext,
): ShotEvent[] {
  tickCooldowns(cooldowns);
  const shots: ShotEvent[] = [];
  const killCtx: ZombieKillCtx = { special, buildings, godMode, regen };

  for (const [sessionId, player] of state.players) {
    const input = inputs.get(sessionId);
    const wantsShot = Boolean(input?.isShooting || pendingShots.has(sessionId));
    pendingShots.delete(sessionId);
    if (!playerCanAct(player) || !wantsShot || input?.isMelee || input?.isHarvesting || input?.isUsingPotion) {
      continue;
    }
    if ((cooldowns.get(sessionId) ?? 0) > 0) {
      continue;
    }
    const weapon = input?.weapon ?? player.weapon;

    if (weapon === WeaponType.BAZOOKA) {
      if (!player.fireballUnlocked) {
        continue;
      }
      if (!consumeSpecialShot(state, sessionId, player, WeaponType.BAZOOKA)) {
        continue;
      }
      const fireball = weaponStats(WeaponType.BAZOOKA, playerWeaponLevel(player, WeaponType.BAZOOKA));
      const muzzle = weaponMuzzleWorld(player.x, player.y, player.aim, WeaponType.BAZOOKA);
      const hit = firstTargetInAim(
        state,
        hash,
        sessionId,
        player,
        player.aim,
        fireball.range,
        godMode,
        muzzle,
      );
      const impact = shotImpact(muzzle, player.aim, fireball.range, hit);
      const endX = impact.x;
      const endY = impact.y;
      if (hit) {
        damageTarget(state, sessionId, player, hit, fireball.damage, hash, killCtx, regen, lastHitBy, lastHitWeapon, WeaponType.BAZOOKA, tanks);
      }
      applyAoe(state, sessionId, player, hash, hit, endX, endY, fireball.aoeRadius ?? 0, fireball.damage, killCtx, godMode, regen, lastHitBy, lastHitWeapon, WeaponType.BAZOOKA, tanks);
      cooldowns.set(sessionId, fireball.cooldown / 1000);
      shots.push({
        sessionId,
        x: muzzle.x,
        y: muzzle.y,
        aim: player.aim,
        endX,
        endY,
        weapon: WeaponType.BAZOOKA,
      });
      continue;
    }

    if (weapon === WeaponType.SNIPER) {
      if (!player.staffUnlocked) {
        continue;
      }
      if (!consumeSpecialShot(state, sessionId, player, WeaponType.SNIPER)) {
        continue;
      }
      const staff = weaponStats(WeaponType.SNIPER, playerWeaponLevel(player, WeaponType.SNIPER));
      const muzzle = weaponMuzzleWorld(player.x, player.y, player.aim, WeaponType.SNIPER);
      const hit = firstTargetInAim(
        state,
        hash,
        sessionId,
        player,
        player.aim,
        staff.range,
        godMode,
        muzzle,
      );
      const impact = shotImpact(muzzle, player.aim, staff.range, hit);
      const endX = impact.x;
      const endY = impact.y;
      const chain: { x: number; y: number }[] = [];
      if (hit) {
        damageTarget(state, sessionId, player, hit, staff.damage, hash, killCtx, regen, lastHitBy, lastHitWeapon, WeaponType.SNIPER, tanks);
        if (hit.kind === "zombie") {
          chain.push(...chainLightning(state, player, hash, hit.id, hit.x, hit.y, staff.chainCount ?? 0, staff.chainRange ?? 0, staff.damage, killCtx));
        }
      }
      cooldowns.set(sessionId, staff.cooldown / 1000);
      const shot: ShotEvent = {
        sessionId,
        x: muzzle.x,
        y: muzzle.y,
        aim: player.aim,
        endX,
        endY,
        weapon: WeaponType.SNIPER,
      };
      if (chain.length > 0) {
        shot.chain = chain;
      }
      shots.push(shot);
      continue;
    }

    if (!player.bowUnlocked) {
      continue;
    }
    const bow = weaponStats(WeaponType.AUTOMATIC_RIFLE, playerWeaponLevel(player, WeaponType.AUTOMATIC_RIFLE));
    const muzzle = weaponMuzzleWorld(player.x, player.y, player.aim, WeaponType.AUTOMATIC_RIFLE);
    const hit = firstTargetInAim(
      state,
      hash,
      sessionId,
      player,
      player.aim,
      bow.range,
      godMode,
      muzzle,
    );
    if (hit) {
      damageTarget(state, sessionId, player, hit, bow.damage, hash, killCtx, regen, lastHitBy, lastHitWeapon, WeaponType.AUTOMATIC_RIFLE, tanks);
    }
    const impact = shotImpact(muzzle, player.aim, bow.range, hit);
    const endX = impact.x;
    const endY = impact.y;
    cooldowns.set(sessionId, bow.cooldown / 1000);
    shots.push({
      sessionId,
      x: muzzle.x,
      y: muzzle.y,
      aim: player.aim,
      endX,
      endY,
      weapon: WeaponType.AUTOMATIC_RIFLE,
    });
  }

  return shots;
}

export function resolveMelee(
  state: GameState,
  inputs: Map<string, StoredInput>,
  cooldowns: Map<string, number>,
  hash: SpatialHash,
  killCtx: ZombieKillCtx,
  pendingMelee: Set<string>,
  lastHitBy: Map<string, string>,
  lastHitWeapon: Map<string, string>,
  tanks: TankContext,
): SwordSwingEvent[] {
  tickCooldowns(cooldowns);
  const swings: SwordSwingEvent[] = [];

  for (const [sessionId, player] of state.players) {
    const input = inputs.get(sessionId);
    const wantsMelee = Boolean(input?.isMelee || pendingMelee.has(sessionId));
    pendingMelee.delete(sessionId);
    if (!playerCanAct(player) || !wantsMelee || input?.isShooting || input?.isHarvesting || input?.isUsingPotion) {
      continue;
    }
    if ((cooldowns.get(sessionId) ?? 0) > 0) {
      continue;
    }
    const weapon = input?.weapon ?? player.weapon;

    if (weapon === WeaponType.HAMMER) {
      if (!player.hammerUnlocked) {
        continue;
      }
      const hammer = weaponStats(WeaponType.HAMMER, playerWeaponLevel(player, WeaponType.HAMMER));
      const hits = hitZombiesInCone(
        state,
        player,
        hammer.range,
        weaponConeRad(hammer.cone),
        hammer.damage,
        hash,
        killCtx,
      );
      hitPlayersInCone(state, sessionId, player, hammer.range, weaponConeRad(hammer.cone), hammer.damage, hash, killCtx.godMode, killCtx.regen, lastHitBy, lastHitWeapon, WeaponType.HAMMER);
      for (const id of hits) {
        knockbackZombie(state, hash, player.x, player.y, id, hammer.knockback ?? 0);
      }
      cooldowns.set(sessionId, hammer.cooldown / 1000);
      swings.push({
        sessionId,
        x: player.x,
        y: player.y,
        aim: player.aim,
        weapon: WeaponType.HAMMER,
      });
      continue;
    }

    if (weapon === WeaponType.SPEAR) {
      if (!player.spearUnlocked) {
        continue;
      }
      const spear = weaponStats(WeaponType.SPEAR, playerWeaponLevel(player, WeaponType.SPEAR));
      hitZombiesAlongThrust(state, player, spear.range, spear.damage, hash, killCtx);
      cooldowns.set(sessionId, spear.cooldown / 1000);
      swings.push({
        sessionId,
        x: player.x,
        y: player.y,
        aim: player.aim,
        weapon: WeaponType.SPEAR,
      });
      continue;
    }

    if (!player.swordUnlocked) {
      continue;
    }
    const sword = weaponStats(WeaponType.BEAM_SABER, playerWeaponLevel(player, WeaponType.BEAM_SABER));
    hitZombiesInCone(state, player, sword.range, weaponConeRad(sword.cone), sword.damage, hash, killCtx);
    hitPlayersInCone(state, sessionId, player, sword.range, weaponConeRad(sword.cone), sword.damage, hash, killCtx.godMode, killCtx.regen, lastHitBy, lastHitWeapon, WeaponType.BEAM_SABER);
    hitTanksInCone(state, player, sword.range, weaponConeRad(sword.cone), sword.damage, hash, tanks);
    cooldowns.set(sessionId, sword.cooldown / 1000);
    swings.push({
      sessionId,
      x: player.x,
      y: player.y,
      aim: player.aim,
      weapon: WeaponType.BEAM_SABER,
    });
  }

  return swings;
}

export function hitZombiesInCone(
  state: GameState,
  player: Player,
  range: number,
  coneHalf: number,
  damage: number,
  hash: SpatialHash,
  killCtx: ZombieKillCtx,
): string[] {
  const hits: string[] = [];
  for (const id of hash.nearbyZombieIds(player.x, player.y, range + MAX_HURTBOX_EXTENT)) {
    const zombie = state.zombies.get(id);
    if (!zombie) {
      continue;
    }
    const hurt = getHurtbox(zombie.x, zombie.y, zombie.type);
    const closest = closestPointOnCapsuleSpine(hurt, player.x, player.y);
    const dx = closest.x - player.x;
    const dy = closest.y - player.y;
    const dist = Math.hypot(dx, dy) - hurt.radius;
    if (dist > range) {
      continue;
    }
    if (dist > 0.001) {
      const angleTo = Math.atan2(dy, dx);
      if (Math.abs(wrapAngle(angleTo - player.aim)) > coneHalf) {
        continue;
      }
    }
    if (mapSegmentBlocked(player.x, player.y, zombie.x, zombie.y)) {
      continue;
    }
    hits.push(id);
  }
  const living: string[] = [];
  for (const id of hits) {
    damageZombie(state, player, id, damage, hash, killCtx);
    if (state.zombies.has(id)) {
      living.push(id);
    }
  }
  return living;
}

function hitZombiesAlongThrust(
  state: GameState,
  player: Player,
  range: number,
  damage: number,
  hash: SpatialHash,
  killCtx: ZombieKillCtx,
): void {
  const dirX = Math.cos(player.aim);
  const dirY = Math.sin(player.aim);
  const playerCap = {
    x: player.x,
    y: player.y,
    radius: playerRadius(),
    halfLen: playerHalfLen(),
  };
  const hits: string[] = [];
  for (const id of hash.nearbyZombieIds(player.x, player.y, range + MAX_HURTBOX_EXTENT)) {
    const zombie = state.zombies.get(id);
    if (!zombie) {
      continue;
    }
    const hurt = getHurtbox(zombie.x, zombie.y, zombie.type);
    const alongRay = rayHitsCapsule(player.x, player.y, dirX, dirY, range, hurt);
    const touching = capsuleGap(playerCap, hurt) <= 2;
    if (alongRay === undefined && !touching) {
      continue;
    }
    hits.push(id);
  }
  for (const id of hits) {
    damageZombie(state, player, id, damage, hash, killCtx);
  }
}

function chainLightning(
  state: GameState,
  player: Player,
  hash: SpatialHash,
  originId: string,
  originX: number,
  originY: number,
  hops: number,
  range: number,
  damage: number,
  killCtx: ZombieKillCtx,
): { x: number; y: number }[] {
  const visited = new Set<string>([originId]);
  const chain: { x: number; y: number }[] = [];
  let x = originX;
  let y = originY;
  for (let hop = 0; hop < hops; hop += 1) {
    const next = nearestZombieInRange(state, hash, x, y, range, visited);
    if (!next) {
      break;
    }
    visited.add(next.id);
    chain.push({ x: next.x, y: next.y });
    damageZombie(state, player, next.id, damage, hash, killCtx);
    x = next.x;
    y = next.y;
  }
  return chain;
}

function nearestZombieInRange(
  state: GameState,
  hash: SpatialHash,
  x: number,
  y: number,
  range: number,
  visited: Set<string>,
): { id: string; x: number; y: number } | undefined {
  let closest: { id: string; x: number; y: number; dist: number } | undefined;
  for (const id of hash.nearbyZombieIds(x, y, range + MAX_HURTBOX_EXTENT)) {
    if (visited.has(id)) {
      continue;
    }
    const zombie = state.zombies.get(id);
    if (!zombie) {
      continue;
    }
    const dist = pointCapsuleGap(x, y, getHurtbox(zombie.x, zombie.y, zombie.type));
    if (dist > range) {
      continue;
    }
    if (!closest || dist < closest.dist) {
      closest = { id, x: zombie.x, y: zombie.y, dist };
    }
  }
  return closest;
}

function applyAoe(
  state: GameState,
  attackerId: string,
  player: Player,
  hash: SpatialHash,
  primary: AimHit | undefined,
  x: number,
  y: number,
  radius: number,
  damage: number,
  killCtx: ZombieKillCtx,
  godMode: Set<string>,
  regen: RegenContext,
  lastHitBy: Map<string, string>,
  lastHitWeapon: Map<string, string>,
  weapon: string,
  tanks: TankContext,
): void {
  for (const id of hash.nearbyZombieIds(x, y, radius + MAX_HURTBOX_EXTENT)) {
    if (primary?.kind === "zombie" && id === primary.id) {
      continue;
    }
    const zombie = state.zombies.get(id);
    if (!zombie) {
      continue;
    }
    if (!circleOverlapsCapsule({ x, y, radius }, getHurtbox(zombie.x, zombie.y, zombie.type))) {
      continue;
    }
    damageZombie(state, player, id, damage, hash, killCtx);
  }
  for (const id of hash.nearbyPlayerIds(x, y, radius + PLAYER_HIT_RADIUS)) {
    if (id === attackerId || (primary?.kind === "player" && id === primary.id)) {
      continue;
    }
    const other = state.players.get(id);
    if (!other || !canHitPlayer(player, attackerId, other, id, godMode)) {
      continue;
    }
    if (Math.hypot(other.x - x, other.y - y) > radius + PLAYER_HIT_RADIUS) {
      continue;
    }
    damagePlayer(other, id, attackerId, mechDamage(player.mech, damage), godMode, regen, lastHitBy, lastHitWeapon, weapon);
  }
  for (const id of hash.nearbyTankIds(x, y, radius + GAME_CONFIG.TANKS.HIT_RADIUS)) {
    if (primary?.kind === "tank" && id === primary.id) {
      continue;
    }
    const tank = state.tanks.get(id);
    if (!tank || tank.hp <= 0) {
      continue;
    }
    if (Math.hypot(tank.x - x, tank.y - y) > radius + GAME_CONFIG.TANKS.HIT_RADIUS) {
      continue;
    }
    damageTank(state, hash, tanks, id, mechDamage(player.mech, damage));
  }
}

function knockbackZombie(
  state: GameState,
  hash: SpatialHash,
  fromX: number,
  fromY: number,
  zombieId: string,
  distance: number,
): void {
  const zombie = state.zombies.get(zombieId);
  if (!zombie || distance <= 0) {
    return;
  }
  const dx = zombie.x - fromX;
  const dy = zombie.y - fromY;
  const length = Math.hypot(dx, dy);
  const nx = length > 0 ? dx / length : 1;
  const ny = length > 0 ? dy / length : 0;
  const pushed = clampToMap(zombie.x + nx * distance, zombie.y + ny * distance);
  const separated = separateFromBuildings(
    state,
    hash,
    pushed.x,
    pushed.y,
    zombieRadius(zombie.type),
    zombieHalfLen(zombie.type),
    zombieId,
    zombieCapsuleAxis(zombie.type),
  );
  zombie.x = separated.x;
  zombie.y = separated.y;
  hash.upsertZombie(zombieId, zombie.x, zombie.y, zombieQueryExtent(zombie.type), zombie.partyId);
}

function damageZombie(
  state: GameState,
  player: Player,
  zombieId: string,
  damage: number,
  hash: SpatialHash,
  killCtx: ZombieKillCtx,
): void {
  const zombie = state.zombies.get(zombieId);
  if (!zombie) {
    return;
  }
  zombie.hp = Math.max(0, zombie.hp - damage);
  if (zombie.hp > 0) {
    return;
  }
  destroyZombie(
    state,
    hash,
    zombieId,
    killCtx.special,
    killCtx.buildings,
    killCtx.godMode,
    killCtx.regen,
    player,
  );
}

function firstTargetInAim(
  state: GameState,
  hash: SpatialHash,
  attackerId: string,
  player: Player,
  aim: number,
  range: number,
  godMode: Set<string>,
  origin: { x: number; y: number },
): AimHit | undefined {
  const originX = origin.x;
  const originY = origin.y;
  const dirX = Math.cos(aim);
  const dirY = Math.sin(aim);
  let closest: AimHit | undefined;
  const obstacleT = firstMapObstacleHit(originX, originY, dirX, dirY, range);
  let closestT = obstacleT ?? range + 1;

  for (const id of hash.nearbyZombieIds(originX, originY, range + MAX_HURTBOX_EXTENT)) {
    const zombie = state.zombies.get(id);
    if (!zombie) {
      continue;
    }
    const t = rayHitsCapsule(originX, originY, dirX, dirY, range, getHurtbox(zombie.x, zombie.y, zombie.type));
    if (t === undefined || t >= closestT) {
      continue;
    }
    closestT = t;
    closest = { kind: "zombie", id, x: originX + dirX * t, y: originY + dirY * t };
  }

  for (const id of hash.nearbyPlayerIds(originX, originY, range + PLAYER_HIT_RADIUS)) {
    const other = state.players.get(id);
    if (!other || !canHitPlayer(player, attackerId, other, id, godMode)) {
      continue;
    }
    const t = rayHitsCapsule(originX, originY, dirX, dirY, range, {
      x: other.x,
      y: other.y,
      radius: PLAYER_HIT_RADIUS,
      halfLen: 0,
    });
    if (t === undefined || t >= closestT) {
      continue;
    }
    closestT = t;
    closest = { kind: "player", id, x: originX + dirX * t, y: originY + dirY * t };
  }

  for (const id of hash.nearbyTankIds(originX, originY, range + GAME_CONFIG.TANKS.HIT_RADIUS)) {
    const tank = state.tanks.get(id);
    if (!tank || tank.hp <= 0) {
      continue;
    }
    const t = rayHitsCapsule(originX, originY, dirX, dirY, range, {
      x: tank.x,
      y: tank.y,
      radius: GAME_CONFIG.TANKS.HIT_RADIUS,
      halfLen: 0,
    });
    if (t === undefined || t >= closestT) {
      continue;
    }
    closestT = t;
    closest = { kind: "tank", id, x: originX + dirX * t, y: originY + dirY * t };
  }

  return closest;
}

function shotImpact(
  origin: { x: number; y: number },
  aim: number,
  range: number,
  hit: AimHit | undefined,
): { x: number; y: number } {
  if (hit) {
    return { x: hit.x, y: hit.y };
  }
  const dirX = Math.cos(aim);
  const dirY = Math.sin(aim);
  const obstacleT = firstMapObstacleHit(origin.x, origin.y, dirX, dirY, range);
  const t = obstacleT ?? range;
  return { x: origin.x + dirX * t, y: origin.y + dirY * t };
}

function hitPlayersInCone(
  state: GameState,
  attackerId: string,
  player: Player,
  range: number,
  coneHalf: number,
  damage: number,
  hash: SpatialHash,
  godMode: Set<string>,
  regen: RegenContext,
  lastHitBy: Map<string, string>,
  lastHitWeapon: Map<string, string>,
  weapon: string,
): void {
  for (const id of hash.nearbyPlayerIds(player.x, player.y, range + PLAYER_HIT_RADIUS)) {
    const other = state.players.get(id);
    if (!other || !canHitPlayer(player, attackerId, other, id, godMode)) {
      continue;
    }
    const dx = other.x - player.x;
    const dy = other.y - player.y;
    const dist = Math.hypot(dx, dy) - PLAYER_HIT_RADIUS;
    if (dist > range) {
      continue;
    }
    if (dist > 0.001) {
      const angleTo = Math.atan2(dy, dx);
      if (Math.abs(wrapAngle(angleTo - player.aim)) > coneHalf) {
        continue;
      }
    }
    if (mapSegmentBlocked(player.x, player.y, other.x, other.y)) {
      continue;
    }
    damagePlayer(other, id, attackerId, mechDamage(player.mech, damage), godMode, regen, lastHitBy, lastHitWeapon, weapon);
  }
}

function damageTarget(
  state: GameState,
  attackerId: string,
  player: Player,
  hit: AimHit,
  damage: number,
  hash: SpatialHash,
  killCtx: ZombieKillCtx,
  regen: RegenContext,
  lastHitBy: Map<string, string>,
  lastHitWeapon: Map<string, string>,
  weapon: string,
  tanks: TankContext,
): void {
  if (hit.kind === "zombie") {
    damageZombie(state, player, hit.id, damage, hash, killCtx);
    return;
  }
  if (hit.kind === "tank") {
    damageTank(state, hash, tanks, hit.id, mechDamage(player.mech, damage));
    return;
  }
  const other = state.players.get(hit.id);
  if (other) {
    damagePlayer(other, hit.id, attackerId, mechDamage(player.mech, damage), killCtx.godMode, regen, lastHitBy, lastHitWeapon, weapon);
  }
}

function hitTanksInCone(
  state: GameState,
  player: Player,
  range: number,
  coneHalf: number,
  damage: number,
  hash: SpatialHash,
  tanks: TankContext,
): void {
  const hitRadius = GAME_CONFIG.TANKS.HIT_RADIUS;
  for (const id of hash.nearbyTankIds(player.x, player.y, range + hitRadius)) {
    const tank = state.tanks.get(id);
    if (!tank || tank.hp <= 0) {
      continue;
    }
    const dx = tank.x - player.x;
    const dy = tank.y - player.y;
    const dist = Math.hypot(dx, dy) - hitRadius;
    if (dist > range) {
      continue;
    }
    if (dist > 0.001) {
      const angleTo = Math.atan2(dy, dx);
      if (Math.abs(wrapAngle(angleTo - player.aim)) > coneHalf) {
        continue;
      }
    }
    if (mapSegmentBlocked(player.x, player.y, tank.x, tank.y)) {
      continue;
    }
    damageTank(state, hash, tanks, id, mechDamage(player.mech, damage));
  }
}

function canHitPlayer(
  attacker: Player,
  attackerId: string,
  target: Player,
  targetId: string,
  godMode: Set<string>,
): boolean {
  if (targetId === attackerId || godMode.has(targetId) || !playerCanAct(target)) {
    return false;
  }
  const attackerParty = attacker.partyId || attackerId;
  const targetParty = target.partyId || targetId;
  return attackerParty !== targetParty;
}

function damagePlayer(
  target: Player,
  targetId: string,
  attackerId: string,
  damage: number,
  godMode: Set<string>,
  regen: RegenContext,
  lastHitBy: Map<string, string>,
  lastHitWeapon: Map<string, string>,
  weapon: string,
): void {
  if (godMode.has(targetId) || !playerCanAct(target)) {
    return;
  }
  let remaining = damage;
  const shield = Math.max(0, target.shield ?? 0);
  if (shield > 0) {
    const absorbed = Math.min(shield, remaining);
    target.shield = shield - absorbed;
    remaining -= absorbed;
  }
  if (remaining > 0) {
    target.hp = Math.max(0, target.hp - remaining);
  }
  lastHitBy.set(targetId, attackerId);
  lastHitWeapon.set(targetId, weapon);
  markPlayerDamaged(regen, targetId);
}

function tickCooldowns(cooldowns: Map<string, number>): void {
  for (const sessionId of cooldowns.keys()) {
    const remaining = cooldowns.get(sessionId) ?? 0;
    cooldowns.set(sessionId, Math.max(0, remaining - DT));
  }
}

function wrapAngle(radians: number): number {
  let value = radians;
  while (value > Math.PI) {
    value -= Math.PI * 2;
  }
  while (value < -Math.PI) {
    value += Math.PI * 2;
  }
  return value;
}

