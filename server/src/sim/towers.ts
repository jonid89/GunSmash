import {
  BuildingType,
  TICK_RATE,
  TOWER_COOLDOWN,
  TOWER_DAMAGE,
  TOWER_RANGE,
  type TowerShotEvent,
} from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import { spawnZombies, type SpawnContext } from "./waves.js";

const DT = 1 / TICK_RATE;
const COOLDOWN_SEC = TOWER_COOLDOWN / 1000;

export function resolveTowers(
  state: GameState,
  cooldowns: Map<string, number>,
  spawn: SpawnContext,
): TowerShotEvent[] {
  pruneMissingTowers(state, cooldowns);
  const shots: TowerShotEvent[] = [];

  for (const id of cooldowns.keys()) {
    const remaining = cooldowns.get(id) ?? 0;
    cooldowns.set(id, Math.max(0, remaining - DT));
  }

  for (const [id, building] of state.buildings) {
    if (building.type !== BuildingType.TOWER) {
      continue;
    }
    if (!cooldowns.has(id)) {
      cooldowns.set(id, 0);
    }
    if ((cooldowns.get(id) ?? 0) > 0) {
      continue;
    }

    const target = closestZombieInRange(state, building.x, building.y);
    if (!target) {
      continue;
    }

    target.zombie.hp = Math.max(0, target.zombie.hp - TOWER_DAMAGE);
    cooldowns.set(id, COOLDOWN_SEC);
    shots.push({
      startX: building.x,
      startY: building.y,
      endX: target.zombie.x,
      endY: target.zombie.y,
    });

    if (target.zombie.hp <= 0) {
      state.zombies.delete(target.id);
      spawnZombies(state, spawn);
    }
  }

  return shots;
}

function closestZombieInRange(
  state: GameState,
  x: number,
  y: number,
): { id: string; zombie: { x: number; y: number; hp: number } } | undefined {
  let closestId: string | undefined;
  let closestZombie: { x: number; y: number; hp: number } | undefined;
  let closestDist = TOWER_RANGE;

  for (const [id, zombie] of state.zombies) {
    const dist = Math.hypot(zombie.x - x, zombie.y - y);
    if (dist > TOWER_RANGE) {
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
    if (!building || building.type !== BuildingType.TOWER) {
      cooldowns.delete(id);
    }
  }
}
