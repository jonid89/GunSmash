import {
  BuildingType,
  GAME_CONFIG,
  clampToMap,
  isCombatTower,
  zombieAttackCooldownSec,
  zombieAttackRange,
  zombieDef,
  playerExtent,
  zombieExtent,
  zombieHalfLen,
  zombieRadius,
  zombieStats,
  aabbFromCenter,
  capsuleAabbGap,
  verticalCapsuleGap,
} from "@zombs/shared";
import type { Building } from "../state/Building.js";
import type { GameState } from "../state/GameState.js";
import type { Player } from "../state/Player.js";
import { separateFromBuildings, separatePlayer } from "./collision.js";
import { destroyDeadBuilding, type BuildingContext } from "./buildings.js";
import { markPlayerDamaged, type RegenContext } from "./regen.js";
import type { SpatialHash } from "./spatialHash.js";
import {
  destroyZombie,
  tryPukeAt,
  type SpecialZombieEvents,
} from "./zombieSpecial.js";

const DT = 1 / GAME_CONFIG.WORLD.TICK_RATE;
const MELEE_CONTACT_EPS = 2;

type SiegeTarget =
  | { kind: "player"; player: Player; dist: number; x: number; y: number }
  | { kind: "building"; id: string; building: Building; dist: number; x: number; y: number };

export function chaseNearestPlayer(
  state: GameState,
  attackCooldowns: Map<string, number>,
  godMode: Set<string>,
  regen: RegenContext,
  buildings: BuildingContext,
  hash: SpatialHash,
  special: SpecialZombieEvents,
  boomerFuses: Map<string, number>,
): string[] {
  pruneMissing(state, attackCooldowns, boomerFuses);
  const stashOwners: string[] = [];

  for (const [id, zombie] of [...state.zombies.entries()]) {
    const remaining = attackCooldowns.get(id) ?? 0;
    attackCooldowns.set(id, Math.max(0, remaining - DT));

    const fuseLeft = boomerFuses.get(id);
    if (fuseLeft !== undefined) {
      const next = fuseLeft - DT;
      if (next > 0) {
        boomerFuses.set(id, next);
        continue;
      }
      boomerFuses.delete(id);
      destroyZombie(state, hash, id, special, buildings, godMode, regen);
      continue;
    }

    const target = nearestSiegeTarget(state, zombie.x, zombie.y, zombie.type);
    if (!target) {
      continue;
    }

    const def = zombieDef(zombie.type);
    const range = zombieAttackRange(zombie.type);
    const inRange = def.ranged || def.explodes ? target.dist <= range : target.dist <= MELEE_CONTACT_EPS;

    if (def.explodes && inRange) {
      startBoomerFuse(id, zombie.x, zombie.y, def, boomerFuses, special);
      continue;
    }

    if (def.ranged && inRange) {
      tryRangedAttack(state, zombie.x, zombie.y, id, zombie.type, target, attackCooldowns, godMode, regen, buildings, special);
      continue;
    }

    if (target.kind === "player" && inRange) {
      tryAttackPlayer(state, hash, zombie.x, zombie.y, target.player, attackCooldowns, id, godMode, zombie.type, regen);
      continue;
    }

    if (target.kind === "building" && inRange) {
      const ownerId = tryAttackBuilding(
        state,
        target.id,
        target.building,
        attackCooldowns,
        id,
        zombie.type,
        buildings,
      );
      if (ownerId) {
        stashOwners.push(ownerId);
      }
      continue;
    }

    if (tryAttackContact(state, hash, zombie.x, zombie.y, id, zombie.type, def, attackCooldowns, buildings, boomerFuses, special, stashOwners)) {
      continue;
    }

    const dx = target.x - zombie.x;
    const dy = target.y - zombie.y;
    const length = Math.hypot(dx, dy);
    if (length === 0) {
      continue;
    }

    const step = zombieStats(zombie.type).speed * DT;
    zombie.x += (dx / length) * step;
    zombie.y += (dy / length) * step;
    const separated = separateFromBuildings(
      state,
      hash,
      zombie.x,
      zombie.y,
      zombieRadius(zombie.type),
      zombieHalfLen(zombie.type),
      id,
    );
    zombie.x = clamp(separated.x, GAME_CONFIG.WORLD.MAP.minX, GAME_CONFIG.WORLD.MAP.maxX);
    zombie.y = clamp(separated.y, GAME_CONFIG.WORLD.MAP.minY, GAME_CONFIG.WORLD.MAP.maxY);
    hash.upsertZombie(id, zombie.x, zombie.y, zombieExtent(zombie.type));
    tryAttackContact(state, hash, zombie.x, zombie.y, id, zombie.type, def, attackCooldowns, buildings, boomerFuses, special, stashOwners);
  }

  return stashOwners;
}

export function respawnDeadPlayers(state: GameState, godMode: Set<string>, hash: SpatialHash): void {
  for (const [sessionId, player] of state.players) {
    if (godMode.has(sessionId) || player.hp > 0) {
      continue;
    }
    player.hp = player.maxHp || GAME_CONFIG.PLAYER.MAX_HP;
    player.x = GAME_CONFIG.WORLD.MAP.width / 2;
    player.y = GAME_CONFIG.WORLD.MAP.height / 2;
    hash.upsertPlayer(sessionId, player.x, player.y, playerExtent());
  }
}

const GOD_HP = 9999;

export function applyGodMode(state: GameState, godMode: Set<string>): void {
  for (const sessionId of godMode) {
    const player = state.players.get(sessionId);
    if (player) {
      player.hp = GOD_HP;
    }
  }
}

function tryRangedAttack(
  state: GameState,
  zx: number,
  zy: number,
  zombieId: string,
  zombieType: number,
  target: SiegeTarget,
  attackCooldowns: Map<string, number>,
  godMode: Set<string>,
  regen: RegenContext,
  buildings: BuildingContext,
  special: SpecialZombieEvents,
): void {
  if ((attackCooldowns.get(zombieId) ?? 0) > 0) {
    return;
  }
  const damage = zombieStats(zombieType).damage;
  const fx = zombieDef(zombieType).projectile === "fireball" ? "fireball" : "puke";
  tryPukeAt(zombieId, zx, zy, target.x, target.y, special, fx);
  if (target.kind === "player") {
    if (!godMode.has(target.player.id)) {
      target.player.hp = Math.max(0, target.player.hp - damage);
      markPlayerDamaged(regen, target.player.id);
    }
  } else if (state.buildings.has(target.id)) {
    target.building.hp = Math.max(0, target.building.hp - damage);
    if (target.building.hp <= 0) {
      destroyDeadBuilding(state, target.id, buildings);
    }
  }
  attackCooldowns.set(zombieId, zombieAttackCooldownSec(zombieType));
}

function tryAttackPlayer(
  state: GameState,
  hash: SpatialHash,
  zx: number,
  zy: number,
  player: Player,
  attackCooldowns: Map<string, number>,
  zombieId: string,
  godMode: Set<string>,
  zombieType: number,
  regen: RegenContext,
): void {
  if ((attackCooldowns.get(zombieId) ?? 0) > 0) {
    return;
  }
  if (!godMode.has(player.id)) {
    player.hp = Math.max(0, player.hp - zombieStats(zombieType).damage);
    markPlayerDamaged(regen, player.id);
    const knockback = zombieDef(zombieType).knockback ?? 0;
    if (knockback > 0) {
      knockbackPlayer(state, hash, zx, zy, player, knockback);
    }
  }
  attackCooldowns.set(zombieId, zombieAttackCooldownSec(zombieType));
}

function knockbackPlayer(
  state: GameState,
  hash: SpatialHash,
  fromX: number,
  fromY: number,
  player: Player,
  distance: number,
): void {
  const dx = player.x - fromX;
  const dy = player.y - fromY;
  const length = Math.hypot(dx, dy);
  const nx = length > 0 ? dx / length : 1;
  const ny = length > 0 ? dy / length : 0;
  const pushed = clampToMap(player.x + nx * distance, player.y + ny * distance);
  const separated = separatePlayer(state, hash, pushed.x, pushed.y, true);
  player.x = separated.x;
  player.y = separated.y;
  hash.upsertPlayer(player.id, player.x, player.y, playerExtent());
}

function tryAttackBuilding(
  state: GameState,
  buildingId: string,
  building: Building,
  attackCooldowns: Map<string, number>,
  zombieId: string,
  zombieType: number,
  buildings: BuildingContext,
): string | undefined {
  if (!state.buildings.has(buildingId)) {
    return undefined;
  }
  if ((attackCooldowns.get(zombieId) ?? 0) > 0) {
    return undefined;
  }
  building.hp = Math.max(0, building.hp - zombieStats(zombieType).damage);
  attackCooldowns.set(zombieId, zombieAttackCooldownSec(zombieType));
  if (building.hp > 0) {
    return undefined;
  }
  return destroyDeadBuilding(state, buildingId, buildings);
}

function startBoomerFuse(
  id: string,
  x: number,
  y: number,
  def: ReturnType<typeof zombieDef>,
  boomerFuses: Map<string, number>,
  special: SpecialZombieEvents,
): void {
  const fuseMs = def.fuseMs ?? 800;
  boomerFuses.set(id, fuseMs / 1000);
  special.boomerFuses.push({ id, x, y });
}

function tryAttackContact(
  state: GameState,
  hash: SpatialHash,
  x: number,
  y: number,
  zombieId: string,
  zombieType: number,
  def: ReturnType<typeof zombieDef>,
  attackCooldowns: Map<string, number>,
  buildings: BuildingContext,
  boomerFuses: Map<string, number>,
  special: SpecialZombieEvents,
  stashOwners: string[],
): boolean {
  if (def.ranged) {
    return false;
  }
  const hit = contactingBuilding(state, hash, x, y, zombieType);
  if (!hit) {
    return false;
  }
  if (def.explodes) {
    startBoomerFuse(zombieId, x, y, def, boomerFuses, special);
    return true;
  }
  const ownerId = tryAttackBuilding(
    state,
    hit.id,
    hit.building,
    attackCooldowns,
    zombieId,
    zombieType,
    buildings,
  );
  if (ownerId) {
    stashOwners.push(ownerId);
  }
  return true;
}

function nearestSiegeTarget(state: GameState, x: number, y: number, zombieType: number): SiegeTarget | undefined {
  const def = zombieDef(zombieType);
  const players = livingPlayerTargets(state, x, y, zombieType);
  const stashes = buildingTargets(state, x, y, zombieType, (building) => building.type === BuildingType.STASH);
  const towers = def.ranged
    ? buildingTargets(state, x, y, zombieType, (building) => isCombatTower(building.type))
    : [];

  if (def.focus === "stash") {
    return nearestOf(stashes) ?? nearestOf(players);
  }
  if (def.focus === "player") {
    return nearestOf(players) ?? nearestOf(stashes);
  }

  return nearestOf([...players, ...stashes, ...towers]);
}

function nearestOf(targets: SiegeTarget[]): SiegeTarget | undefined {
  let best: SiegeTarget | undefined;
  let bestDist = Infinity;
  for (const target of targets) {
    if (target.dist < bestDist) {
      bestDist = target.dist;
      best = target;
    }
  }
  return best;
}

function livingPlayerTargets(state: GameState, x: number, y: number, zombieType: number): SiegeTarget[] {
  const out: SiegeTarget[] = [];
  for (const player of state.players.values()) {
    if (player.hp <= 0) {
      continue;
    }
    const dist = playerCapsuleGap(x, y, zombieType, player.x, player.y);
    out.push({ kind: "player", player, dist, x: player.x, y: player.y });
  }
  return out;
}

function buildingTargets(
  state: GameState,
  x: number,
  y: number,
  zombieType: number,
  include: (building: Building) => boolean,
): SiegeTarget[] {
  const out: SiegeTarget[] = [];
  const capsule = {
    x,
    y,
    radius: zombieRadius(zombieType),
    halfLen: zombieHalfLen(zombieType),
  };
  for (const [id, building] of state.buildings) {
    if (!include(building)) {
      continue;
    }
    const box = aabbFromCenter(building.x, building.y, GAME_CONFIG.WORLD.GRID_SIZE);
    const dist = capsuleAabbGap(capsule, box);
    out.push({ kind: "building", id, building, dist, x: building.x, y: building.y });
  }
  return out;
}

function contactingBuilding(
  state: GameState,
  hash: SpatialHash,
  x: number,
  y: number,
  zombieType: number,
): { id: string; building: Building } | undefined {
  const capsule = {
    x,
    y,
    radius: zombieRadius(zombieType),
    halfLen: zombieHalfLen(zombieType),
  };
  const reach = zombieExtent(zombieType) + GAME_CONFIG.WORLD.GRID_SIZE;
  let best: { id: string; building: Building } | undefined;
  let bestDist = MELEE_CONTACT_EPS;
  for (const id of hash.nearbyBuildingIds(x, y, reach)) {
    const building = state.buildings.get(id);
    if (!building) {
      continue;
    }
    const box = hash.buildingAabbs.get(id) ?? aabbFromCenter(building.x, building.y, GAME_CONFIG.WORLD.GRID_SIZE);
    const dist = capsuleAabbGap(capsule, box);
    if (dist <= bestDist) {
      bestDist = dist;
      best = { id, building };
    }
  }
  return best;
}

function pruneMissing(
  state: GameState,
  attackCooldowns: Map<string, number>,
  boomerFuses: Map<string, number>,
): void {
  for (const cooldownId of attackCooldowns.keys()) {
    if (!state.zombies.has(cooldownId)) {
      attackCooldowns.delete(cooldownId);
    }
  }
  for (const fuseId of boomerFuses.keys()) {
    if (!state.zombies.has(fuseId)) {
      boomerFuses.delete(fuseId);
    }
  }
}

function playerCapsuleGap(zx: number, zy: number, zombieType: number, px: number, py: number): number {
  return verticalCapsuleGap(
    { x: zx, y: zy, radius: zombieRadius(zombieType), halfLen: zombieHalfLen(zombieType) },
    {
      x: px,
      y: py,
      radius: GAME_CONFIG.PLAYER.RADIUS,
      halfLen: GAME_CONFIG.PLAYER.HALF_LEN,
    },
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
