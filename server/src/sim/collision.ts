import {
  GAME_CONFIG,
  ResourceType,
  aabbFromCenter,
  buildingWalkableForPlayers,
  capsuleExtent,
  playerExtent,
  resolveCapsuleAabb,
  resolveCapsuleCapsule,
  zombieExtentMax,
  zombieHalfLen,
  zombieRadius,
  type Aabb,
  type Capsule,
} from "@zombs/shared";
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
): { x: number; y: number } {
  const extent = capsuleExtent(radius, halfLen);
  const boxes = hash.nearbyBuildingAabbs(x, y, extent + BUILDING_QUERY_PAD);
  const capsules = nearbyZombieCapsules(state, hash, x, y, extent, excludeZombieId);
  appendPlayerCapsules(state, hash, x, y, extent, capsules);
  appendResourceSolids(state, boxes, capsules);
  return separateAgainst({ x, y, radius, halfLen }, boxes, capsules);
}

export function separatePlayer(
  state: GameState,
  hash: SpatialHash,
  x: number,
  y: number,
  collideWithZombies: boolean,
): { x: number; y: number } {
  const radius = GAME_CONFIG.PLAYER.RADIUS;
  const halfLen = GAME_CONFIG.PLAYER.HALF_LEN;
  const extent = playerExtent();
  const boxes = nearbyPlayerBlockingBuildingAabbs(state, hash, x, y, extent);
  const capsules = collideWithZombies ? nearbyZombieCapsules(state, hash, x, y, extent) : [];
  appendResourceSolids(state, boxes, capsules);
  return separateAgainst({ x, y, radius, halfLen }, boxes, capsules);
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

function appendResourceSolids(state: GameState, boxes: Aabb[], capsules: Capsule[]): void {
  for (const node of state.resources.values()) {
    if (node.type === ResourceType.WOOD) {
      capsules.push({ x: node.x, y: node.y, radius: GAME_CONFIG.RESOURCES.TREE_RADIUS, halfLen: 0 });
      continue;
    }
    boxes.push(aabbFromCenter(node.x, node.y, GAME_CONFIG.RESOURCES.ROCK_SIZE));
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
  const queryR = extent + playerExtent();
  for (const id of hash.nearbyPlayerIds(x, y, queryR)) {
    const player = state.players.get(id);
    if (!player) {
      continue;
    }
    capsules.push({
      x: player.x,
      y: player.y,
      radius: GAME_CONFIG.PLAYER.RADIUS,
      halfLen: GAME_CONFIG.PLAYER.HALF_LEN,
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
  const queryR = extent + zombieExtentMax();
  const capsules: Capsule[] = [];
  for (const id of hash.nearbyZombieIds(x, y, queryR)) {
    if (id === excludeZombieId) {
      continue;
    }
    const zombie = state.zombies.get(id);
    if (!zombie) {
      continue;
    }
    capsules.push({
      x: zombie.x,
      y: zombie.y,
      radius: zombieRadius(zombie.type),
      halfLen: zombieHalfLen(zombie.type),
    });
  }
  return capsules;
}

function separateAgainst(
  moving: Capsule,
  boxes: Aabb[],
  capsules: Capsule[],
): { x: number; y: number } {
  let x = moving.x;
  let y = moving.y;
  const radius = moving.radius;
  const halfLen = moving.halfLen;
  for (let pass = 0; pass < SEPARATION_PASSES; pass += 1) {
    for (const box of boxes) {
      const resolved = resolveCapsuleAabb({ x, y, radius, halfLen }, box);
      x = resolved.x;
      y = resolved.y;
    }
    for (const solid of capsules) {
      const resolved = resolveCapsuleCapsule({ x, y, radius, halfLen }, solid);
      x = resolved.x;
      y = resolved.y;
    }
  }
  return { x, y };
}
