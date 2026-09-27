import { GAME_CONFIG } from "@zombs/shared";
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
