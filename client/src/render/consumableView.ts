import { CONSUMABLE_KIND } from "@gunsmash/shared";
import { Sprite, type Container } from "pixi.js";
import { VFX_FILES, vfxTexture } from "./visualRegistry";

export type ConsumableView = {
  root: Sprite;
  kind: string;
  baseY: number;
};

const views = new Set<ConsumableView>();

export function createConsumableView(kind: string, x: number, y: number): ConsumableView {
  const sprite = new Sprite(vfxTexture(fileForKind(kind)));
  sprite.anchor.set(0.5);
  sprite.eventMode = "none";
  const height = kind === CONSUMABLE_KIND.SHIELD ? 34 : 22;
  const texW = Math.max(1, sprite.texture.width);
  const texH = Math.max(1, sprite.texture.height);
  sprite.height = height;
  sprite.width = height * (texW / texH);
  sprite.position.set(x, y);
  const view: ConsumableView = { root: sprite, kind, baseY: y };
  views.add(view);
  return view;
}

export function destroyConsumableView(view: ConsumableView): void {
  views.delete(view);
  view.root.destroy();
}

export function setConsumableAvailable(view: ConsumableView, available: boolean): void {
  view.root.visible = available;
}

export function placeConsumableView(view: ConsumableView, x: number, y: number, layer: Container): void {
  view.baseY = y;
  view.root.position.set(x, y);
  if (view.root.parent !== layer) {
    layer.addChild(view.root);
  }
}

export function tickConsumableViews(now: number): void {
  for (const view of views) {
    if (view.root.destroyed || !view.root.visible) {
      continue;
    }
    view.root.y = view.baseY + Math.sin(now / 280) * 3;
  }
}

function fileForKind(kind: string): string {
  if (kind === CONSUMABLE_KIND.HEALTH) {
    return VFX_FILES.health;
  }
  if (kind === CONSUMABLE_KIND.SPEED) {
    return VFX_FILES.speed;
  }
  return VFX_FILES.shield;
}
