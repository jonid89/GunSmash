import {
  GAME_CONFIG,
  ResourceType,
  aabbFromCenter,
  buildingWalkableForPlayers,
  buildingWalkableForZombies,
  buildingZombieSpeedScale,
  capsuleExtent,
  capsuleOverlapsAabb,
  playerExtent,
  playerHalfLen,
  playerRadius,
  resolveCapsuleAabb,
  resolveCapsuleCapsule,
  separateCapsuleFromMap,
  zombieCapsule,
  MAX_RESOURCE_EXTENT,
  type Aabb,
  type Capsule,
  type CapsuleAxis,
} from "@gunsmash/shared";
import type { GameState } from "../state/GameState.js";
import type { SpatialHash } from "./spatialHash.js";

const SEPARATION_PASSES = 3;
const BUILDING_QUERY_PAD = GAME_CONFIG.WORLD.GRID_SIZE;

export function separateFromBuildings(
  state: GameState,
  hash: SpatialHash,
  x: number,
  y: number,
  radius: number,
  halfLen: number,
  excludeZombieId?: string,
  axis?: CapsuleAxis,
): { x: number; y: number } {
  const extent = capsuleExtent(radius, halfLen);
  const boxes = nearbyZombieBlockingBuildingAabbs(state, hash, x, y, extent);
  const capsules = nearbyZombieCapsules(state, hash, x, y, extent, excludeZombieId);
  appendPlayerCapsules(state, hash, x, y, extent, capsules);
  appendResourceSolids(state, hash, x, y, extent, boxes, capsules);
  const packed = capsules.length >= 4 || boxes.length > 2;
  const separated = separateAgainst(makeCapsule(x, y, radius, halfLen, axis), boxes, capsules, packed ? 3 : 1);
  return separateCapsuleFromMap(makeCapsule(separated.x, separated.y, radius, halfLen, axis));
}

export function separatePlayer(
  state: GameState,
  hash: SpatialHash,
  x: number,
  y: number,
  collideWithZombies: boolean,
  excludePlayerId?: string,
): { x: number; y: number } {
  const radius = playerRadius();
  const halfLen = playerHalfLen();
  const extent = playerExtent();
  const boxes = nearbyPlayerBlockingBuildingAabbs(state, hash, x, y, extent);
  const capsules = collideWithZombies ? nearbyZombieCapsules(state, hash, x, y, extent) : [];
  appendLivingPlayerCapsules(state, hash, x, y, extent, capsules, excludePlayerId);
  appendTankCapsules(state, hash, x, y, extent, capsules);
  appendResourceSolids(state, hash, x, y, extent, boxes, capsules);
  const separated = separateAgainst({ x, y, radius, halfLen }, boxes, capsules);
  return separateCapsuleFromMap({ x: separated.x, y: separated.y, radius, halfLen });
}

export function zombieSpeedScaleAt(
  state: GameState,
  hash: SpatialHash,
  x: number,
  y: number,
  zombieType: number,
): number {
  const capsule = zombieCapsule(x, y, zombieType);
  const extent = capsuleExtent(capsule.radius, capsule.halfLen);
  let scale = 1;
  for (const id of hash.nearbyBuildingIds(x, y, extent + BUILDING_QUERY_PAD)) {
    const building = state.buildings.get(id);
    if (!building) {
      continue;
    }
    const next = buildingZombieSpeedScale(building.type);
    if (next >= 1) {
      continue;
    }
    const box = hash.buildingAabbs.get(id);
    if (box && capsuleOverlapsAabb(capsule, box)) {
      scale = Math.min(scale, next);
    }
  }
  return scale;
}

function nearbyZombieBlockingBuildingAabbs(
  state: GameState,
  hash: SpatialHash,
  x: number,
  y: number,
  extent: number,
): Aabb[] {
  const boxes: Aabb[] = [];
  for (const id of hash.nearbyBuildingIds(x, y, extent + BUILDING_QUERY_PAD)) {
    const building = state.buildings.get(id);
    if (!building || buildingWalkableForZombies(building.type)) {
      continue;
    }
    const box = hash.buildingAabbs.get(id);
    if (box) {
      boxes.push(box);
    }
  }
  return boxes;
}

function nearbyPlayerBlockingBuildingAabbs(
  state: GameState,
  hash: SpatialHash,
  x: number,
  y: number,
  extent: number,
): Aabb[] {
  const boxes: Aabb[] = [];
  for (const id of hash.nearbyBuildingIds(x, y, extent + BUILDING_QUERY_PAD)) {
    const building = state.buildings.get(id);
    if (!building || buildingWalkableForPlayers(building.type)) {
      continue;
    }
    const box = hash.buildingAabbs.get(id);
    if (box) {
      boxes.push(box);
    }
  }
  return boxes;
}

function appendResourceSolids(
  state: GameState,
  hash: SpatialHash,
  x: number,
  y: number,
  extent: number,
  boxes: Aabb[],
  capsules: Capsule[],
): void {
  for (const id of hash.nearbyResourceIds(x, y, extent + MAX_RESOURCE_EXTENT)) {
    const node = state.resources.get(id);
    if (!node) {
      continue;
    }
    const size =
      node.type === ResourceType.WOOD
        ? GAME_CONFIG.RESOURCES.TREE_SIZE
        : GAME_CONFIG.RESOURCES.ROCK_SIZE;
    boxes.push(aabbFromCenter(node.x, node.y, size));
  }
}

function appendPlayerCapsules(
  state: GameState,
  hash: SpatialHash,
  x: number,
  y: number,
  extent: number,
  capsules: Capsule[],
): void {
  appendLivingPlayerCapsules(state, hash, x, y, extent, capsules);
}

function appendLivingPlayerCapsules(
  state: GameState,
  hash: SpatialHash,
  x: number,
  y: number,
  extent: number,
  capsules: Capsule[],
  excludePlayerId?: string,
): void {
  const queryR = extent * 2;
  for (const id of hash.nearbyPlayerIds(x, y, queryR)) {
    if (id === excludePlayerId) {
      continue;
    }
    const player = state.players.get(id);
    if (!player || player.isDead || player.hp <= 0 || player.isConnected === false) {
      continue;
    }
    capsules.push({
      x: player.x,
      y: player.y,
      radius: playerRadius(),
      halfLen: playerHalfLen(),
    });
  }
}

function appendTankCapsules(
  state: GameState,
  hash: SpatialHash,
  x: number,
  y: number,
  extent: number,
  capsules: Capsule[],
): void {
  const radius = GAME_CONFIG.TANKS.RADIUS;
  for (const id of hash.nearbyTankIds(x, y, extent + radius + 8)) {
    const tank = state.tanks.get(id);
    if (!tank || tank.hp <= 0) {
      continue;
    }
    capsules.push({
      x: tank.x,
      y: tank.y,
      radius,
      halfLen: 0,
    });
  }
}

function nearbyZombieCapsules(
  state: GameState,
  hash: SpatialHash,
  x: number,
  y: number,
  extent: number,
  excludeZombieId?: string,
): Capsule[] {
  const queryR = extent;
  const capsules: Capsule[] = [];
  for (const id of hash.nearbyZombieIds(x, y, queryR)) {
    if (id === excludeZombieId) {
      continue;
    }
    const zombie = state.zombies.get(id);
    if (!zombie) {
      continue;
    }
    capsules.push(zombieCapsule(zombie.x, zombie.y, zombie.type));
  }
  return capsules;
}

function separateAgainst(
  moving: Capsule,
  boxes: Aabb[],
  capsules: Capsule[],
  passes = SEPARATION_PASSES,
): { x: number; y: number } {
  let x = moving.x;
  let y = moving.y;
  const radius = moving.radius;
  const halfLen = moving.halfLen;
  for (let pass = 0; pass < passes; pass += 1) {
    for (const box of boxes) {
      const resolved = resolveCapsuleAabb(makeCapsule(x, y, radius, halfLen, moving.axis), box);
      x = resolved.x;
      y = resolved.y;
    }
    for (const solid of capsules) {
      const resolved = resolveCapsuleCapsule(makeCapsule(x, y, radius, halfLen, moving.axis), solid);
      x = resolved.x;
      y = resolved.y;
    }
  }
  return { x, y };
}

function makeCapsule(
  x: number,
  y: number,
  radius: number,
  halfLen: number,
  axis?: CapsuleAxis,
): Capsule {
  return axis === "x" ? { x, y, radius, halfLen, axis } : { x, y, radius, halfLen };
}
