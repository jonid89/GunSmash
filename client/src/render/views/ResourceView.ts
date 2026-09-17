import { ResourceType, RESOURCE_ROCK_SIZE, RESOURCE_TREE_RADIUS } from "@zombs/shared";
import { Graphics } from "pixi.js";

export function createResourceView(type: string): Graphics {
  const graphic = new Graphics();
  if (type === ResourceType.WOOD) {
    graphic.circle(0, 0, RESOURCE_TREE_RADIUS).fill(0x22c55e);
    graphic.stroke({ width: 2, color: 0x166534 });
    return graphic;
  }
  graphic.rect(-RESOURCE_ROCK_SIZE / 2, -RESOURCE_ROCK_SIZE / 2, RESOURCE_ROCK_SIZE, RESOURCE_ROCK_SIZE).fill(0x9ca3af);
  graphic.stroke({ width: 2, color: 0x4b5563 });
  return graphic;
}
