import { GAME_CONFIG } from "../GameConfig.js";
import { ResourceType } from "../protocol.js";
import { buildingCellsWide } from "../catalogs/buildings.js";
import { playerHalfLen, playerRadius, zombieCapsule } from "../catalogs/zombies.js";
import {
  aabbFromCenter,
  aabbsOverlap,
  capsuleOverlapsAabb,
  circleOverlapsAabb,
  type Capsule,
} from "./collision.js";

export function buildCellAabb(x: number, y: number) {
  return aabbFromCenter(x, y, GAME_CONFIG.WORLD.GRID_SIZE);
}

export function buildingOccupiesCell(
  cellX: number,
  cellY: number,
  buildingX: number,
  buildingY: number,
  type = "",
): boolean {
  const cell = GAME_CONFIG.WORLD.GRID_SIZE;
  const wide = buildingCellsWide(type);
  if (cellY !== buildingY) {
    return false;
  }
  const maxX = buildingX + (wide - 1) * cell;
  return cellX >= buildingX && cellX <= maxX && (cellX - buildingX) % cell === 0;
}

export function resourceOccupiesCell(
  cellX: number,
  cellY: number,
  node: { x: number; y: number; type?: string },
): boolean {
  const cell = buildCellAabb(cellX, cellY);
  if (node.type === ResourceType.WOOD) {
    return circleOverlapsAabb(
      { x: node.x, y: node.y, radius: GAME_CONFIG.RESOURCES.TREE_RADIUS },
      cell,
    );
  }
  return aabbsOverlap(cell, aabbFromCenter(node.x, node.y, GAME_CONFIG.RESOURCES.ROCK_SIZE));
}

export function actorOccupiesCell(cellX: number, cellY: number, capsule: Capsule): boolean {
  return capsuleOverlapsAabb(capsule, buildCellAabb(cellX, cellY));
}

export function playerOccupiesCell(
  cellX: number,
  cellY: number,
  player: { x: number; y: number; hp?: number },
): boolean {
  if ((player.hp ?? 1) <= 0) {
    return false;
  }
  return actorOccupiesCell(cellX, cellY, {
    x: player.x,
    y: player.y,
    radius: playerRadius(),
    halfLen: playerHalfLen(),
  });
}

export function zombieOccupiesCell(
  cellX: number,
  cellY: number,
  zombie: { x: number; y: number; type?: number },
): boolean {
  return actorOccupiesCell(cellX, cellY, zombieCapsule(zombie.x, zombie.y, zombie.type ?? 0));
}
