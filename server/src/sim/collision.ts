import {
  GRID_SIZE,
  RESOURCE_ROCK_SIZE,
  RESOURCE_TREE_RADIUS,
  ResourceType,
  ZOMBIE_RADIUS,
  aabbFromCenter,
  resolveCircleAabb,
  resolveCircleCircle,
  type Aabb,
  type Circle,
} from "@zombs/shared";
import type { GameState } from "../state/GameState.js";

const SEPARATION_PASSES = 3;

export function buildingAabbs(state: GameState): Aabb[] {
  const boxes: Aabb[] = [];
  for (const building of state.buildings.values()) {
    boxes.push(aabbFromCenter(building.x, building.y, GRID_SIZE));
  }
  return boxes;
}

export function separateFromBuildings(
  state: GameState,
  x: number,
  y: number,
  radius: number,
): { x: number; y: number } {
  return separateAgainst(x, y, radius, buildingAabbs(state), []);
}

export function separatePlayer(
  state: GameState,
  x: number,
  y: number,
  radius: number,
): { x: number; y: number } {
  const boxes = buildingAabbs(state);
  const circles: Circle[] = [];
  for (const node of state.resources.values()) {
    if (node.type === ResourceType.WOOD) {
      circles.push({ x: node.x, y: node.y, radius: RESOURCE_TREE_RADIUS });
      continue;
    }
    boxes.push(aabbFromCenter(node.x, node.y, RESOURCE_ROCK_SIZE));
  }
  for (const zombie of state.zombies.values()) {
    circles.push({ x: zombie.x, y: zombie.y, radius: ZOMBIE_RADIUS });
  }
  return separateAgainst(x, y, radius, boxes, circles);
}

function separateAgainst(
  startX: number,
  startY: number,
  radius: number,
  boxes: readonly Aabb[],
  circles: readonly Circle[],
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
