import { GAME_CONFIG } from "@zombs/shared";
import { Graphics } from "pixi.js";

export function createMapFloor(): Graphics {
  const floor = new Graphics();
  floor.rect(
    GAME_CONFIG.WORLD.MAP.minX,
    GAME_CONFIG.WORLD.MAP.minY,
    GAME_CONFIG.WORLD.MAP.width,
    GAME_CONFIG.WORLD.MAP.height,
  );
  floor.fill({ color: 0x163016 });
  floor.stroke({ width: 6, color: 0x2d5a2d });
  floor.eventMode = "none";
  return floor;
}
