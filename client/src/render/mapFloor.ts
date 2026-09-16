import { MAP_BOUNDS } from "@zombs/shared";
import { Graphics } from "pixi.js";

export function createMapFloor(): Graphics {
  const floor = new Graphics();
  floor.rect(MAP_BOUNDS.minX, MAP_BOUNDS.minY, MAP_BOUNDS.width, MAP_BOUNDS.height);
  floor.fill({ color: 0x163016 });
  floor.stroke({ width: 6, color: 0x2d5a2d });
  floor.eventMode = "none";
  return floor;
}
