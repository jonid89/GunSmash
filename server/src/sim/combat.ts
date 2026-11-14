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
  weaponStats,
  zombieCapsuleAxis,
  zombieHalfLen,
  zombieQueryExtent,
  zombieRadius,
  playerHalfLen,
  playerRadius,
  type ShotEvent,
  type SwordSwingEvent,
} from "@nomadfort/shared";
import type { GameState } from "../state/GameState.js";
import type { Player } from "../state/Player.js";
import type { StoredInput } from "../types/inputBuffer.js";
import { separateFromBuildings } from "./collision.js";
import type { SpatialHash } from "./spatialHash.js";
import type { BuildingContext } from "./buildings.js";
import type { RegenContext } from "./regen.js";
import { playerCanAct } from "./death.js";
import { destroyZombie, type SpecialZombieEvents, type ZombieKillCtx } from "./zombieSpecial.js";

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
): ShotEvent[] {
  tickCooldowns(cooldowns);
  const shots: ShotEvent[] = [];
  const killCtx: ZombieKillCtx = { special, buildings, godMode, regen };

  for (const [sessionId, player] of state.players) {
    const input = inputs.get(sessionId);
    if (!playerCanAct(player) || !input?.isShooting || input.isMelee || input.isHarvesting || input.isUsingPotion) {
      continue;
    }
    if ((cooldowns.get(sessionId) ?? 0) > 0) {
      continue;
    }

    if (input.weapon === WeaponType.FIREBALL) {
      if (!player.fireballUnlocked) {
        continue;
      }
      const fireball = weaponStats(WeaponType.FIREBALL, playerWeaponLevel(player, WeaponType.FIREBALL));
      const hit = firstZombieInAim(
        state,
        hash,
        player.x,
        player.y,
        player.aim,
        fireball.range,
      );
      const endX = hit ? hit.x : player.x + Math.cos(player.aim) * fireball.range;
      const endY = hit ? hit.y : player.y + Math.sin(player.aim) * fireball.range;
      if (hit) {
        damageZombie(state, player, hit.id, fireball.damage, hash, killCtx);
      }
      applyAoe(state, player, hash, hit?.id, endX, endY, fireball.aoeRadius ?? 0, fireball.damage, killCtx);
      cooldowns.set(sessionId, fireball.cooldown / 1000);
      shots.push({
        sessionId,
        x: player.x,
        y: player.y,
        aim: player.aim,
        endX,
        endY,
        weapon: WeaponType.FIREBALL,
      });
      continue;
    }

    if (input.weapon === WeaponType.STAFF) {
      if (!player.staffUnlocked) {
        continue;
      }
      const staff = weaponStats(WeaponType.STAFF, playerWeaponLevel(player, WeaponType.STAFF));
      const hit = firstZombieInAim(
        state,
        hash,
        player.x,
        player.y,
        player.aim,
        staff.range,
      );
      const endX = hit ? hit.x : player.x + Math.cos(player.aim) * staff.range;
      const endY = hit ? hit.y : player.y + Math.sin(player.aim) * staff.range;
      const chain: { x: number; y: number }[] = [];
      if (hit) {
        damageZombie(state, player, hit.id, staff.damage, hash, killCtx);
        chain.push(...chainLightning(state, player, hash, hit.id, hit.x, hit.y, staff.chainCount ?? 0, staff.chainRange ?? 0, staff.damage, killCtx));
      }
      cooldowns.set(sessionId, staff.cooldown / 1000);
      const shot: ShotEvent = {
        sessionId,
        x: player.x,
        y: player.y,
        aim: player.aim,
        endX,
        endY,
        weapon: WeaponType.STAFF,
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
    const bow = weaponStats(WeaponType.BOW, playerWeaponLevel(player, WeaponType.BOW));
    const hit = firstZombieInAim(
      state,
      hash,
      player.x,
      player.y,
      player.aim,
      bow.range,
    );
    if (hit) {
      damageZombie(state, player, hit.id, bow.damage, hash, killCtx);
    }
    const endX = hit ? hit.x : player.x + Math.cos(player.aim) * bow.range;
    const endY = hit ? hit.y : player.y + Math.sin(player.aim) * bow.range;
    cooldowns.set(sessionId, bow.cooldown / 1000);
    shots.push({
      sessionId,
      x: player.x,
      y: player.y,
      aim: player.aim,
      endX,
      endY,
      weapon: WeaponType.BOW,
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
): SwordSwingEvent[] {
  tickCooldowns(cooldowns);
  const swings: SwordSwingEvent[] = [];

  for (const [sessionId, player] of state.players) {
    const input = inputs.get(sessionId);
    if (!playerCanAct(player) || !input?.isMelee || input.isShooting || input.isHarvesting || input.isUsingPotion) {
      continue;
    }
    if ((cooldowns.get(sessionId) ?? 0) > 0) {
      continue;
    }

    if (input.weapon === WeaponType.HAMMER) {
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

    if (input.weapon === WeaponType.SPEAR) {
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
    const sword = weaponStats(WeaponType.SWORD, playerWeaponLevel(player, WeaponType.SWORD));
    hitZombiesInCone(state, player, sword.range, weaponConeRad(sword.cone), sword.damage, hash, killCtx);
    cooldowns.set(sessionId, sword.cooldown / 1000);
    swings.push({
      sessionId,
      x: player.x,
      y: player.y,
      aim: player.aim,
      weapon: WeaponType.SWORD,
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
  player: Player,
  hash: SpatialHash,
  primaryId: string | undefined,
  x: number,
  y: number,
  radius: number,
  damage: number,
  killCtx: ZombieKillCtx,
): void {
  for (const id of hash.nearbyZombieIds(x, y, radius + MAX_HURTBOX_EXTENT)) {
    if (id === primaryId) {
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

function firstZombieInAim(
  state: GameState,
  hash: SpatialHash,
  originX: number,
  originY: number,
  aim: number,
  range: number,
): { id: string; x: number; y: number } | undefined {
  const dirX = Math.cos(aim);
  const dirY = Math.sin(aim);
  let closest: { id: string; x: number; y: number } | undefined;
  let closestT = range + 1;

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
    closest = { id, x: originX + dirX * t, y: originY + dirY * t };
  }

  return closest;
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

