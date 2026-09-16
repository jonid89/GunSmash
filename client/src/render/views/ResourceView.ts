import { ResourceType } from "@zombs/shared";
import { Graphics } from "pixi.js";

const TREE_RADIUS = 16;
const ROCK_SIZE = 22;

export function createResourceView(type: string): Graphics {
  const graphic = new Graphics();
  if (type === ResourceType.WOOD) {
    graphic.circle(0, 0, TREE_RADIUS).fill(0x22c55e);
    graphic.stroke({ width: 2, color: 0x166534 });
    return graphic;
  }
  graphic.rect(-ROCK_SIZE / 2, -ROCK_SIZE / 2, ROCK_SIZE, ROCK_SIZE).fill(0x9ca3af);
  graphic.stroke({ width: 2, color: 0x4b5563 });
  return graphic;
}
