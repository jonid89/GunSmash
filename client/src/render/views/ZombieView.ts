import { zombieVisualId } from "@zombs/shared";
import { Sprite } from "pixi.js";
import { atlasTexture, lookupZombieVisual } from "../visualRegistry";

export function createZombieView(type: number = 0): Sprite {
  const sprite = new Sprite();
  sprite.anchor.set(0.5, 0.5);
  setZombieAppearance(sprite, type);
  return sprite;
}

export function setZombieAppearance(sprite: Sprite, type: number): void {
  const visual = lookupZombieVisual(zombieVisualId(type));
  sprite.texture = atlasTexture(visual.frame);
  sprite.anchor.set(0.5, 0.5);
  sprite.width = visual.size;
  sprite.height = visual.size;
}

export function setZombieRotation(sprite: Sprite, fromX: number, fromY: number, toX: number, toY: number): void {
  const dx = toX - fromX;
  const dy = toY - fromY;
  if (dx === 0 && dy === 0) {
    return;
  }
  sprite.rotation = Math.atan2(dy, dx);
}
