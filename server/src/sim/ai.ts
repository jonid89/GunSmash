import {
  BuildingType,
  GAME_CONFIG,
  zombieAttackCooldownSec,
  zombieAttackRange,
  zombieDef,
  playerExtent,
  zombieExtent,
  zombieHalfLen,
  zombieRadius,
  zombieStats,
  aabbFromCenter,
  closestPointOnAabb,
  distSqPointToVerticalCapsule,
} from "@zombs/shared";
import type { Building } from "../state/Building.js";
import type { GameState } from "../state/GameState.js";
import type { Player } from "../state/Player.js";
import { separateFromBuildings } from "./collision.js";
import { destroyDeadBuilding, type BuildingContext } from "./buildings.js";
import { markPlayerDamaged, type RegenContext } from "./regen.js";
import type { SpatialHash } from "./spatialHash.js";
import {
  destroyZombie,
  tryPukeAt,
  type SpecialZombieEvents,
} from "./zombieSpecial.js";

const DT = 1 / GAME_CONFIG.WORLD.TICK_RATE;
const BLOCKED_MOVE_RATIO = 0.2;

type SiegeTarget =
  | { kind: "player"; player: Player; dist: number; x: number; y: number }
  | { kind: "stash"; id: string; building: Building; dist: number; x: number; y: number };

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

    const target = nearestSiegeTarget(state, zombie.x, zombie.y);
    if (!target) {
      continue;
    }

    const def = zombieDef(zombie.type);
    const range = zombieAttackRange(zombie.type);
    const inRange = target.dist <= range;

    if (def.explodes && inRange) {
      const fuseMs = def.fuseMs ?? 800;
      boomerFuses.set(id, fuseMs / 1000);
      special.boomerFuses.push({ id, x: zombie.x, y: zombie.y });
      continue;
    }

    if (def.ranged && inRange) {
      tryRangedAttack(state, zombie.x, zombie.y, id, zombie.type, target, attackCooldowns, godMode, regen, buildings, special);
      continue;
    }

    if (target.kind === "player" && target.dist <= range) {
      tryAttackPlayer(target.player, attackCooldowns, id, godMode, zombie.type, regen);
      continue;
    }

    if (target.kind === "stash" && inRange) {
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

    const dx = target.x - zombie.x;
    const dy = target.y - zombie.y;
    const length = Math.hypot(dx, dy);
    if (length === 0) {
      continue;
    }

    const beforeX = zombie.x;
    const beforeY = zombie.y;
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

    const moved = Math.hypot(zombie.x - beforeX, zombie.y - beforeY);
    if (moved >= step * BLOCKED_MOVE_RATIO) {
      continue;
    }

    const blocking = blockingBuilding(state, hash, beforeX, beforeY, dx, dy, range);
    if (blocking) {
      zombie.x = beforeX;
      zombie.y = beforeY;
      hash.upsertZombie(id, zombie.x, zombie.y, zombieExtent(zombie.type));
      if (def.explodes) {
        const fuseMs = def.fuseMs ?? 800;
        boomerFuses.set(id, fuseMs / 1000);
        special.boomerFuses.push({ id, x: zombie.x, y: zombie.y });
        continue;
      }
      const ownerId = tryAttackBuilding(
        state,
        blocking.id,
        blocking.building,
        attackCooldowns,
        id,
        zombie.type,
        buildings,
      );
      if (ownerId) {
        stashOwners.push(ownerId);
      }
    }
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
  }
  attackCooldowns.set(zombieId, zombieAttackCooldownSec(zombieType));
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

function nearestSiegeTarget(state: GameState, x: number, y: number): SiegeTarget | undefined {
  let best: SiegeTarget | undefined;
  let bestDist = Infinity;

  for (const player of state.players.values()) {
    if (player.hp <= 0) {
      continue;
    }
    const dist = playerSurfaceDist(x, y, player.x, player.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = { kind: "player", player, dist, x: player.x, y: player.y };
    }
  }

  for (const [id, building] of state.buildings) {
    if (building.type !== BuildingType.STASH) {
      continue;
    }
    const box = aabbFromCenter(building.x, building.y, GAME_CONFIG.WORLD.GRID_SIZE);
    const closest = closestPointOnAabb(x, y, box);
    const dist = Math.hypot(closest.x - x, closest.y - y);
    if (dist < bestDist) {
      bestDist = dist;
      best = { kind: "stash", id, building, dist, x: building.x, y: building.y };
    }
  }

  return best;
}

function blockingBuilding(
  state: GameState,
  hash: SpatialHash,
  x: number,
  y: number,
  dirX: number,
  dirY: number,
  attackRange: number,
): { id: string; building: Building } | undefined {
  let best: { id: string; building: Building } | undefined;
  let bestDist = attackRange;
  const dirLen = Math.hypot(dirX, dirY);
  const nx = dirLen === 0 ? 0 : dirX / dirLen;
  const ny = dirLen === 0 ? 0 : dirY / dirLen;
  const reach = attackRange + GAME_CONFIG.WORLD.GRID_SIZE;

  for (const id of hash.nearbyBuildingIds(x, y, reach)) {
    const building = state.buildings.get(id);
    if (!building) {
      continue;
    }
    const box = hash.buildingAabbs.get(id) ?? aabbFromCenter(building.x, building.y, GAME_CONFIG.WORLD.GRID_SIZE);
    const closest = closestPointOnAabb(x, y, box);
    const dist = Math.hypot(closest.x - x, closest.y - y);
    if (dist > attackRange) {
      continue;
    }
    const toX = building.x - x;
    const toY = building.y - y;
    if (toX * nx + toY * ny < 0) {
      continue;
    }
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

function playerSurfaceDist(zx: number, zy: number, px: number, py: number): number {
  const spine = Math.sqrt(
    distSqPointToVerticalCapsule(zx, zy, {
      x: px,
      y: py,
      radius: GAME_CONFIG.PLAYER.RADIUS,
      halfLen: GAME_CONFIG.PLAYER.HALF_LEN,
    }),
  );
  return Math.max(0, spine - GAME_CONFIG.PLAYER.RADIUS);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
