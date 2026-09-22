import { buildingLevelStats, GAME_CONFIG, type TowerShotEvent } from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import type { SpatialHash } from "./spatialHash.js";

const DT = 1 / GAME_CONFIG.WORLD.TICK_RATE;

export function resolveTowers(
  state: GameState,
  cooldowns: Map<string, number>,
  hash: SpatialHash,
): TowerShotEvent[] {
  pruneMissingTowers(state, cooldowns);
  const shots: TowerShotEvent[] = [];

  for (const id of cooldowns.keys()) {
    const remaining = cooldowns.get(id) ?? 0;
    cooldowns.set(id, Math.max(0, remaining - DT));
  }

  for (const [id, building] of state.buildings) {
    const combat = buildingLevelStats(building.type, building.level);
    if (combat.damage <= 0 || combat.range <= 0) {
      continue;
    }
    if (!cooldowns.has(id)) {
      cooldowns.set(id, 0);
    }
    if ((cooldowns.get(id) ?? 0) > 0) {
      continue;
    }

    const target = closestZombieInRange(state, hash, building.x, building.y, combat.range);
    if (!target) {
      continue;
    }

    target.zombie.hp = Math.max(0, target.zombie.hp - combat.damage);
    cooldowns.set(id, combat.cooldown / 1000);
    shots.push({
      startX: building.x,
      startY: building.y,
      endX: target.zombie.x,
      endY: target.zombie.y,
    });

    if (target.zombie.hp <= 0) {
      state.zombies.delete(target.id);
      hash.remove(target.id);
    }
  }

  return shots;
}

function closestZombieInRange(
  state: GameState,
  hash: SpatialHash,
  x: number,
  y: number,
  range: number,
): { id: string; zombie: { x: number; y: number; hp: number } } | undefined {
  let closestId: string | undefined;
  let closestZombie: { x: number; y: number; hp: number } | undefined;
  let closestDist: number = range;

  for (const id of hash.nearbyZombieIds(x, y, range)) {
    const zombie = state.zombies.get(id);
    if (!zombie) {
      continue;
    }
    const dist = Math.hypot(zombie.x - x, zombie.y - y);
    if (dist > range) {
      continue;
    }
    if (dist < closestDist) {
      closestDist = dist;
      closestId = id;
      closestZombie = zombie;
    }
  }

  if (!closestId || !closestZombie) {
    return undefined;
  }
  return { id: closestId, zombie: closestZombie };
}

function pruneMissingTowers(state: GameState, cooldowns: Map<string, number>): void {
  for (const id of cooldowns.keys()) {
    const building = state.buildings.get(id);
    if (!building) {
      cooldowns.delete(id);
      continue;
    }
    const combat = buildingLevelStats(building.type, building.level);
    if (combat.damage <= 0 || combat.range <= 0) {
      cooldowns.delete(id);
    }
  }
}
