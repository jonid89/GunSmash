import { Sprite, Texture } from "pixi.js";
import { ResourceType } from "@zombs/shared";
import { atlasTexture, lookupDecorationVisual, lookupResourceVisual } from "../visualRegistry";

export function createResourceView(type: string): Sprite {
  const visual = lookupResourceVisual(type);
  const sprite = new Sprite(visual.frame ? atlasTexture(visual.frame) : Texture.WHITE);
  sprite.anchor.set(0.5);
  sprite.tint = visual.tint;
  if (type === ResourceType.WOOD) {
    const texW = Math.max(1, sprite.texture.width);
    sprite.scale.set(visual.width / texW);
  } else {
    sprite.width = visual.width;
    sprite.height = visual.height;
  }
  return sprite;
}

export function createDecorationView(visualId: string): Sprite {
  const visual = lookupDecorationVisual(visualId);
  const sprite = new Sprite(visual.frame ? atlasTexture(visual.frame) : Texture.WHITE);
  sprite.anchor.set(0.5);
  sprite.tint = visual.tint;
  sprite.width = visual.width;
  sprite.height = visual.height;
  sprite.eventMode = "none";
  return sprite;
}
