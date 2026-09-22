import { zombieVisualId } from "@zombs/shared";
import { Sprite } from "pixi.js";
import { atlasTexture, lookupZombieVisual } from "../visualRegistry";

export function createZombieView(type: number = 0): Sprite {
  const sprite = new Sprite();
  sprite.anchor.set(0.5);
  setZombieAppearance(sprite, type);
  return sprite;
}

export function setZombieAppearance(sprite: Sprite, type: number): void {
  const visual = lookupZombieVisual(zombieVisualId(type));
  sprite.texture = atlasTexture(visual.frame);
  sprite.width = visual.size;
  sprite.height = visual.size;
}
