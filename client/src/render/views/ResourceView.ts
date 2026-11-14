import { Container, Sprite, Texture } from "pixi.js";
import { ResourceType } from "@nomadfort/shared";
import { atlasTexture, lookupDecorationVisual, lookupResourceVisual } from "../visualRegistry";
import { makeGroundShadow, SHADOW_WIDTH_SCALE } from "../groundShadow";

export function createResourceView(type: string): Container {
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
  const root = new Container();
  root.sortableChildren = true;
  root.addChild(makeGroundShadow(sprite.width * SHADOW_WIDTH_SCALE, sprite.height / 2), sprite);
  return root;
}

export function resourceSpriteSize(view: Container): { width: number; height: number } {
  for (const child of view.children) {
    if (child instanceof Sprite) {
      return { width: child.width, height: child.height };
    }
  }
  return { width: 0, height: 0 };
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
