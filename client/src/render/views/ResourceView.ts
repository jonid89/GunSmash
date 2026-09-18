import { GAME_CONFIG, ResourceType } from "@zombs/shared";
import { Graphics } from "pixi.js";

export function createResourceView(type: string): Graphics {
  const graphic = new Graphics();
  if (type === ResourceType.WOOD) {
    graphic.circle(0, 0, GAME_CONFIG.RESOURCES.TREE_RADIUS).fill(0x22c55e);
    graphic.stroke({ width: 2, color: 0x166534 });
    return graphic;
  }
  graphic.rect(
    -GAME_CONFIG.RESOURCES.ROCK_SIZE / 2,
    -GAME_CONFIG.RESOURCES.ROCK_SIZE / 2,
    GAME_CONFIG.RESOURCES.ROCK_SIZE,
    GAME_CONFIG.RESOURCES.ROCK_SIZE,
  ).fill(0x9ca3af);
  graphic.stroke({ width: 2, color: 0x4b5563 });
  return graphic;
}
