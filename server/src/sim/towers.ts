import {
  BuildingType,
  buildingLevelStats,
  circleOverlapsCapsule,
  GAME_CONFIG,
  getHurtbox,
  MAX_HURTBOX_EXTENT,
  pointCapsuleGap,
  type TowerShotEvent,
} from "@zombs/shared";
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

    const target = closestZombieInRange(
      state,
      hash,
      building.x,
      building.y,
      combat.range,
      building.partyId || building.ownerId,
    );
    if (!target) {
      continue;
    }

    const impactX = target.zombie.x;
    const impactY = target.zombie.y;
    damageZombie(state, hash, target.id, combat.damage, killCtx);
    if (building.type === BuildingType.CANNON_TOWER && (combat.aoeRadius ?? 0) > 0) {
      applyAoe(
        state,
        hash,
        target.id,
        impactX,
        impactY,
        combat.aoeRadius ?? 0,
        combat.damage,
        killCtx,
        building.partyId || building.ownerId,
      );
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
  partyId: string,
): void {
  const ids = hash.nearbyZombieIds(x, y, radius + MAX_HURTBOX_EXTENT, partyId);
  for (const id of ids) {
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
  partyId: string,
): { id: string; zombie: { x: number; y: number; hp: number } } | undefined {
  let closestId: string | undefined;
  let closestZombie: { x: number; y: number; hp: number } | undefined;
  let closestDist: number = range;

  for (const id of hash.nearbyZombieIds(x, y, range + MAX_HURTBOX_EXTENT, partyId)) {
    const zombie = state.zombies.get(id);
    if (!zombie) {
      continue;
    }
    const dist = pointCapsuleGap(x, y, getHurtbox(zombie.x, zombie.y, zombie.type));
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
