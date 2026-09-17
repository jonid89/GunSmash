import {
  BuildingType,
  GRID_SIZE,
  MAP_BOUNDS,
  PLAYER_MAX_HP,
  TICK_RATE,
  ZOMBIE_ATTACK_COOLDOWN,
  ZOMBIE_ATTACK_RANGE,
  ZOMBIE_RADIUS,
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

const DT = 1 / TICK_RATE;
const ATTACK_COOLDOWN_SEC = ZOMBIE_ATTACK_COOLDOWN / 1000;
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

    if (target.kind === "player" && target.dist <= ZOMBIE_ATTACK_RANGE) {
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
    const separated = separateFromBuildings(state, zombie.x, zombie.y, ZOMBIE_RADIUS);
    zombie.x = clamp(separated.x, MAP_BOUNDS.minX, MAP_BOUNDS.maxX);
    zombie.y = clamp(separated.y, MAP_BOUNDS.minY, MAP_BOUNDS.maxY);

    const moved = Math.hypot(zombie.x - beforeX, zombie.y - beforeY);
    if (moved >= step * BLOCKED_MOVE_RATIO) {
      continue;
    }

    const blocking = blockingBuilding(state, beforeX, beforeY, dx, dy);
    if (blocking) {
      zombie.x = beforeX;
      zombie.y = beforeY;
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

export function respawnDeadPlayers(state: GameState, godMode: Set<string>): void {
  for (const [sessionId, player] of state.players) {
    if (godMode.has(sessionId) || player.hp > 0) {
      continue;
    }
    player.hp = PLAYER_MAX_HP;
    player.x = MAP_BOUNDS.width / 2;
    player.y = MAP_BOUNDS.height / 2;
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
  const box = aabbFromCenter(building.x, building.y, GRID_SIZE);
  const closest = closestPointOnAabb(x, y, box);
  return Math.hypot(closest.x - x, closest.y - y) <= ZOMBIE_ATTACK_RANGE;
}

function blockingBuilding(
  state: GameState,
  x: number,
  y: number,
  dirX: number,
  dirY: number,
): { id: string; building: Building } | undefined {
  let best: { id: string; building: Building } | undefined;
  let bestDist = ZOMBIE_ATTACK_RANGE;
  const dirLen = Math.hypot(dirX, dirY);
  const nx = dirLen === 0 ? 0 : dirX / dirLen;
  const ny = dirLen === 0 ? 0 : dirY / dirLen;

  for (const [id, building] of state.buildings) {
    if (!inMeleeOfBuilding(x, y, building)) {
      continue;
    }
    const toX = building.x - x;
    const toY = building.y - y;
    if (toX * nx + toY * ny < 0) {
      continue;
    }
    const box = aabbFromCenter(building.x, building.y, GRID_SIZE);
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
