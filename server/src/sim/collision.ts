import {
  GRID_SIZE,
  aabbFromCenter,
  resolveCircleAabbs,
  type Aabb,
} from "@zombs/shared";
import type { GameState } from "../state/GameState.js";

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
  return resolveCircleAabbs({ x, y, radius }, buildingAabbs(state));
}
