import {
  BuildingType,
  GAME_CONFIG,
  zombieStats,
  aabbFromCenter,
  closestPointOnAabb,
} from "@zombs/shared";
import type { Building } from "../state/Building.js";
import type { GameState } from "../state/GameState.js";
import type { Player } from "../state/Player.js";
import { separateFromBuildings } from "./collision.js";
import { destroyDeadBuilding, type BuildingContext } from "./buildings.js";
import { markPlayerDamaged, type RegenContext } from "./regen.js";
import type { SpatialHash } from "./spatialHash.js";

const DT = 1 / GAME_CONFIG.WORLD.TICK_RATE;
const ATTACK_COOLDOWN_SEC = GAME_CONFIG.ZOMBIES.ATTACK_COOLDOWN_MS / 1000;
const BLOCKED_MOVE_RATIO = 0.2;

type SiegeTarget =
  | { kind: "player"; player: Player; dist: number }
  | { kind: "stash"; id: string; building: Building; dist: number };

export function chaseNearestPlayer(
  state: GameState,
  attackCooldowns: Map<string, number>,
  godMode: Set<string>,
  regen: RegenContext,
  buildings: BuildingContext,
  hash: SpatialHash,
): string[] {
  pruneMissing(state, attackCooldowns);
  const stashOwners: string[] = [];

  for (const [id, zombie] of state.zombies) {
    const remaining = attackCooldowns.get(id) ?? 0;
    attackCooldowns.set(id, Math.max(0, remaining - DT));

    const target = nearestSiegeTarget(state, zombie.x, zombie.y);
    if (!target) {
      continue;
    }

    if (target.kind === "player" && target.dist <= GAME_CONFIG.ZOMBIES.ATTACK_RANGE) {
      tryAttackPlayer(target.player, attackCooldowns, id, godMode, zombie.type, regen);
      continue;
    }

    if (target.kind === "stash" && inMeleeOfBuilding(zombie.x, zombie.y, target.building)) {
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

    const dx = target.kind === "player" ? target.player.x - zombie.x : target.building.x - zombie.x;
    const dy = target.kind === "player" ? target.player.y - zombie.y : target.building.y - zombie.y;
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
      GAME_CONFIG.ZOMBIES.RADIUS,
      id,
    );
    zombie.x = clamp(separated.x, GAME_CONFIG.WORLD.MAP.minX, GAME_CONFIG.WORLD.MAP.maxX);
    zombie.y = clamp(separated.y, GAME_CONFIG.WORLD.MAP.minY, GAME_CONFIG.WORLD.MAP.maxY);
    hash.upsertZombie(id, zombie.x, zombie.y);

    const moved = Math.hypot(zombie.x - beforeX, zombie.y - beforeY);
    if (moved >= step * BLOCKED_MOVE_RATIO) {
      continue;
    }

    const blocking = blockingBuilding(state, hash, beforeX, beforeY, dx, dy);
    if (blocking) {
      zombie.x = beforeX;
      zombie.y = beforeY;
      hash.upsertZombie(id, zombie.x, zombie.y);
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
    hash.upsertPlayer(sessionId, player.x, player.y);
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
  attackCooldowns.set(zombieId, ATTACK_COOLDOWN_SEC);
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
  attackCooldowns.set(zombieId, ATTACK_COOLDOWN_SEC);
  if (building.hp > 0) {
    return undefined;
  }
  return destroyDeadBuilding(state, buildingId, buildings);
}

function nearestSiegeTarget(state: GameState, x: number, y: number): SiegeTarget | undefined {
  let best: SiegeTarget | undefined;
  let bestDist = Infinity;

  for (const player of state.players.values()) {
    const dist = Math.hypot(player.x - x, player.y - y);
    if (dist < bestDist) {
      bestDist = dist;
      best = { kind: "player", player, dist };
    }
  }

  for (const [id, building] of state.buildings) {
    if (building.type !== BuildingType.STASH) {
      continue;
    }
    const dist = Math.hypot(building.x - x, building.y - y);
    if (dist < bestDist) {
      bestDist = dist;
      best = { kind: "stash", id, building, dist };
    }
  }

  return best;
}

function inMeleeOfBuilding(x: number, y: number, building: Building): boolean {
  const box = aabbFromCenter(building.x, building.y, GAME_CONFIG.WORLD.GRID_SIZE);
  const closest = closestPointOnAabb(x, y, box);
  return Math.hypot(closest.x - x, closest.y - y) <= GAME_CONFIG.ZOMBIES.ATTACK_RANGE;
}

function blockingBuilding(
  state: GameState,
  hash: SpatialHash,
  x: number,
  y: number,
  dirX: number,
  dirY: number,
): { id: string; building: Building } | undefined {
  let best: { id: string; building: Building } | undefined;
  let bestDist: number = GAME_CONFIG.ZOMBIES.ATTACK_RANGE;
  const dirLen = Math.hypot(dirX, dirY);
  const nx = dirLen === 0 ? 0 : dirX / dirLen;
  const ny = dirLen === 0 ? 0 : dirY / dirLen;
  const reach = GAME_CONFIG.ZOMBIES.ATTACK_RANGE + GAME_CONFIG.WORLD.GRID_SIZE;

  for (const id of hash.nearbyBuildingIds(x, y, reach)) {
    const building = state.buildings.get(id);
    if (!building || !inMeleeOfBuilding(x, y, building)) {
      continue;
    }
    const toX = building.x - x;
    const toY = building.y - y;
    if (toX * nx + toY * ny < 0) {
      continue;
    }
    const box = hash.buildingAabbs.get(id) ?? aabbFromCenter(building.x, building.y, GAME_CONFIG.WORLD.GRID_SIZE);
    const closest = closestPointOnAabb(x, y, box);
    const dist = Math.hypot(closest.x - x, closest.y - y);
    if (dist <= bestDist) {
      bestDist = dist;
      best = { id, building };
    }
  }
  return best;
}

function pruneMissing(state: GameState, attackCooldowns: Map<string, number>): void {
  for (const cooldownId of attackCooldowns.keys()) {
    if (!state.zombies.has(cooldownId)) {
      attackCooldowns.delete(cooldownId);
    }
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
