import { CONSUMABLE_KIND } from "@gunsmash/shared";
import { Sprite, type Container } from "pixi.js";
import { VFX_FILES, mechWeaponSideTexture, vfxTexture } from "./visualRegistry";

export type ConsumableView = {
  root: Sprite;
  kind: string;
  baseY: number;
};

const views = new Set<ConsumableView>();

export function createConsumableView(kind: string, x: number, y: number): ConsumableView {
  const sprite = new Sprite(textureForKind(kind));
  sprite.anchor.set(0.5);
  sprite.eventMode = "none";
  const texW = Math.max(1, sprite.texture.width);
  const texH = Math.max(1, sprite.texture.height);
  if (kind === CONSUMABLE_KIND.BAZOOKA || kind === CONSUMABLE_KIND.SNIPER) {
    const scale = 44 / Math.max(texW, texH);
    sprite.width = texW * scale;
    sprite.height = texH * scale;
  } else {
    const height = heightForKind(kind);
    sprite.height = height;
    sprite.width = height * (texW / texH);
  }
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

function textureForKind(kind: string) {
  if (kind === CONSUMABLE_KIND.BAZOOKA) {
    return mechWeaponSideTexture("fireball");
  }
  if (kind === CONSUMABLE_KIND.SNIPER) {
    return mechWeaponSideTexture("staff");
  }
  return vfxTexture(fileForKind(kind));
}

function heightForKind(kind: string): number {
  if (kind === CONSUMABLE_KIND.SHIELD) {
    return 34;
  }
  if (kind === CONSUMABLE_KIND.RADAR) {
    return 30;
  }
  return 22;
}

function fileForKind(kind: string): string {
  if (kind === CONSUMABLE_KIND.HEALTH) {
    return VFX_FILES.health;
  }
  if (kind === CONSUMABLE_KIND.SPEED) {
    return VFX_FILES.speed;
  }
  if (kind === CONSUMABLE_KIND.RADAR) {
    return VFX_FILES.radar;
  }
  return VFX_FILES.shield;
}
