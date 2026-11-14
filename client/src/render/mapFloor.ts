import { GAME_CONFIG } from "@nomadfort/shared";
import { Graphics } from "pixi.js";
import { PALETTE } from "./palette";

export function createMapFloor(): Graphics {
  const floor = new Graphics();
  floor.rect(
    GAME_CONFIG.WORLD.MAP.minX,
    GAME_CONFIG.WORLD.MAP.minY,
    GAME_CONFIG.WORLD.MAP.width,
    GAME_CONFIG.WORLD.MAP.height,
  );
  floor.fill({ color: PALETTE.world.grass });
  floor.stroke({ width: 6, color: PALETTE.world.grassEdge });
  floor.eventMode = "none";
  return floor;
}

export function createBuildGrid(): Graphics {
  const grid = new Graphics();
  const { minX, minY, width, height } = GAME_CONFIG.WORLD.MAP;
  const size = GAME_CONFIG.WORLD.GRID_SIZE;
  const half = size / 2;
  const startX = minX - half;
  const startY = minY - half;
  const endX = minX + width + half;
  const endY = minY + height + half;
  const stroke = { width: 1, color: GAME_CONFIG.WORLD.GRID_COLOR, alpha: 0.7 };
  for (let x = startX; x <= endX; x += size) {
    grid.moveTo(x, startY).lineTo(x, endY).stroke(stroke);
  }
  for (let y = startY; y <= endY; y += size) {
    grid.moveTo(startX, y).lineTo(endX, y).stroke(stroke);
  }
  grid.eventMode = "none";
  grid.visible = false;
  return grid;
}
