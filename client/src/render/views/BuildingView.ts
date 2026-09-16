import { BuildingType, GRID_SIZE } from "@zombs/shared";
import { Graphics } from "pixi.js";

export function createBuildingView(type: string): Graphics {
  const graphic = new Graphics();
  const size = type === BuildingType.STASH ? GRID_SIZE * 1.4 : GRID_SIZE;
  const color = type === BuildingType.STASH ? 0xeab308 : 0x92400e;
  const stroke = type === BuildingType.STASH ? 0xa16207 : 0x451a03;
  graphic.rect(-size / 2, -size / 2, size, size).fill(color);
  graphic.stroke({ width: 2, color: stroke });
  return graphic;
}
