import { GAME_CONFIG } from "../GameConfig.js";

const { GRID_SIZE, MAP } = GAME_CONFIG.WORLD;

export function snapToGrid(x: number, y: number): { x: number; y: number } {
  return {
    x: Math.round(x / GRID_SIZE) * GRID_SIZE,
    y: Math.round(y / GRID_SIZE) * GRID_SIZE,
  };
}

export function clampToMap(x: number, y: number): { x: number; y: number } {
  return {
    x: Math.min(MAP.maxX, Math.max(MAP.minX, x)),
    y: Math.min(MAP.maxY, Math.max(MAP.minY, y)),
  };
}
