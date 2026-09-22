import { Sprite, Texture } from "pixi.js";
import { atlasTexture, lookupResourceVisual } from "../visualRegistry";

export function createResourceView(type: string): Sprite {
  const visual = lookupResourceVisual(type);
  const sprite = new Sprite(visual.frame ? atlasTexture(visual.frame) : Texture.WHITE);
  sprite.anchor.set(0.5);
  sprite.tint = visual.tint;
  sprite.width = visual.width;
  sprite.height = visual.height;
  return sprite;
}
