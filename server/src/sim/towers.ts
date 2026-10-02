import { BuildingType, buildingLevelStats, GAME_CONFIG, type TowerShotEvent } from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import type { SpatialHash } from "./spatialHash.js";
import { destroyZombie, type ZombieKillCtx } from "./zombieSpecial.js";

const DT = 1 / GAME_CONFIG.WORLD.TICK_RATE;

export function resolveTowers(
  state: GameState,
  cooldowns: Map<string, number>,
  hash: SpatialHash,
  killCtx: ZombieKillCtx,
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

    const impactX = target.zombie.x;
    const impactY = target.zombie.y;
    damageZombie(state, hash, target.id, combat.damage, killCtx);
    if (building.type === BuildingType.CANNON_TOWER && (combat.aoeRadius ?? 0) > 0) {
      applyAoe(state, hash, target.id, impactX, impactY, combat.aoeRadius ?? 0, combat.damage, killCtx);
    }

    cooldowns.set(id, combat.cooldown / 1000);
    shots.push({
      startX: building.x,
      startY: building.y,
      endX: impactX,
      endY: impactY,
      type: building.type,
      buildingId: id,
    });
  }

  return shots;
}

function applyAoe(
  state: GameState,
  hash: SpatialHash,
  primaryId: string,
  x: number,
  y: number,
  radius: number,
  damage: number,
  killCtx: ZombieKillCtx,
): void {
  const ids = hash.nearbyZombieIds(x, y, radius);
  for (const id of ids) {
    if (id === primaryId) {
      continue;
    }
    const zombie = state.zombies.get(id);
    if (!zombie) {
      continue;
    }
    if (Math.hypot(zombie.x - x, zombie.y - y) > radius) {
      continue;
    }
    damageZombie(state, hash, id, damage, killCtx);
  }
}

function damageZombie(
  state: GameState,
  hash: SpatialHash,
  zombieId: string,
  damage: number,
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
  destroyZombie(state, hash, zombieId, killCtx.special, killCtx.buildings, killCtx.godMode, killCtx.regen);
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
