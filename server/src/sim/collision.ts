import {
  GAME_CONFIG,
  ResourceType,
  aabbFromCenter,
  buildingWalkableForPlayers,
  resolveCircleAabb,
  resolveCircleCircle,
  type Aabb,
  type Circle,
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
  excludeZombieId?: string,
): { x: number; y: number } {
  const boxes = hash.nearbyBuildingAabbs(x, y, radius + BUILDING_QUERY_PAD);
  const circles = nearbyZombieCircles(state, hash, x, y, radius, excludeZombieId);
  appendResourceSolids(state, boxes, circles);
  return separateAgainst(x, y, radius, boxes, circles);
}

export function separatePlayer(
  state: GameState,
  hash: SpatialHash,
  x: number,
  y: number,
  radius: number,
): { x: number; y: number } {
  const boxes = nearbyPlayerBlockingBuildingAabbs(state, hash, x, y, radius);
  const circles = nearbyZombieCircles(state, hash, x, y, radius);
  appendResourceSolids(state, boxes, circles);
  return separateAgainst(x, y, radius, boxes, circles);
}

function nearbyPlayerBlockingBuildingAabbs(
  state: GameState,
  hash: SpatialHash,
  x: number,
  y: number,
  radius: number,
): Aabb[] {
  const boxes: Aabb[] = [];
  for (const id of hash.nearbyBuildingIds(x, y, radius + BUILDING_QUERY_PAD)) {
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

function appendResourceSolids(state: GameState, boxes: Aabb[], circles: Circle[]): void {
  for (const node of state.resources.values()) {
    if (node.type === ResourceType.WOOD) {
      circles.push({ x: node.x, y: node.y, radius: GAME_CONFIG.RESOURCES.TREE_RADIUS });
      continue;
    }
    boxes.push(aabbFromCenter(node.x, node.y, GAME_CONFIG.RESOURCES.ROCK_SIZE));
  }
}

function nearbyZombieCircles(
  state: GameState,
  hash: SpatialHash,
  x: number,
  y: number,
  radius: number,
  excludeZombieId?: string,
): Circle[] {
  const zombieRadius = GAME_CONFIG.ZOMBIES.RADIUS;
  const circles: Circle[] = [];
  for (const id of hash.nearbyZombieIds(x, y, radius + zombieRadius)) {
    if (id === excludeZombieId) {
      continue;
    }
    const zombie = state.zombies.get(id);
    if (!zombie) {
      continue;
    }
    circles.push({ x: zombie.x, y: zombie.y, radius: zombieRadius });
  }
  return circles;
}

function separateAgainst(
  startX: number,
  startY: number,
  radius: number,
  boxes: Aabb[],
  circles: Circle[],
): { x: number; y: number } {
  let x = startX;
  let y = startY;
  for (let pass = 0; pass < SEPARATION_PASSES; pass += 1) {
    for (const box of boxes) {
      const resolved = resolveCircleAabb({ x, y, radius }, box);
      x = resolved.x;
      y = resolved.y;
    }
    for (const solid of circles) {
      const resolved = resolveCircleCircle({ x, y, radius }, solid);
      x = resolved.x;
      y = resolved.y;
    }
  }
  return { x, y };
}
