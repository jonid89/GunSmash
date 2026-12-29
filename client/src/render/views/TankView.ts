import { GAME_CONFIG, MECH_AIM } from "@gunsmash/shared";
import { Container, Graphics, Sprite } from "pixi.js";
import { PALETTE } from "../palette";
import { setPlantDepth } from "../depth";
import { tankSpriteTexture, VFX_FILES, vfxTexture } from "../visualRegistry";

const BAR_WIDTH = 34;
const BAR_HEIGHT = 5;
const DISPLAY_HEIGHT = GAME_CONFIG.TANKS.DISPLAY_HEIGHT;
const FACING_OFFSET = MECH_AIM.facingOffset;
const INTERP_MS = 55;
const MOVE_EPS = 0.4;
const EXPLOSION_COUNT = 4;
const EXPLOSION_STAGGER_MS = 55;
const EXPLOSION_MS = 180;
const HURT_MS = 120;

export type TankView = {
  root: Container;
  sprite: Sprite;
  hpFill: Graphics;
  x: number;
  y: number;
  aim: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  slideStart: number;
  hurtUntil: number;
};

const views = new Set<TankView>();

export function createTankView(x: number, y: number, aim: number, hp: number): TankView {
  const root = new Container();
  const sprite = new Sprite(tankSpriteTexture());
  sprite.anchor.set(0.5);
  layoutTankSprite(sprite);
  sprite.rotation = aim + FACING_OFFSET;
  const barY = -DISPLAY_HEIGHT / 2 - 10;
  const hpBg = new Graphics();
  hpBg.rect(-BAR_WIDTH / 2, barY, BAR_WIDTH, BAR_HEIGHT).fill(PALETTE.status.hpTrack);
  const hpFill = new Graphics();
  root.addChild(sprite);
  root.addChild(hpBg);
  root.addChild(hpFill);
  const view: TankView = {
    root,
    sprite,
    hpFill,
    x,
    y,
    aim,
    fromX: x,
    fromY: y,
    toX: x,
    toY: y,
    slideStart: performance.now(),
    hurtUntil: 0,
  };
  setTankHealthBar(view, hp);
  snapTankPose(view, x, y, aim);
  views.add(view);
  return view;
}

export function syncTankRig(view: TankView, x: number, y: number, aim: number): void {
  view.aim = aim;
  view.sprite.rotation = aim + FACING_OFFSET;
  const dist = Math.hypot(x - view.x, y - view.y);
  if (dist <= MOVE_EPS) {
    snapTankPose(view, x, y, aim);
    return;
  }
  view.fromX = view.root.x;
  view.fromY = view.root.y;
  view.toX = x;
  view.toY = y;
  view.slideStart = performance.now();
  view.x = x;
  view.y = y;
}

export function setTankHealthBar(view: TankView, hp: number): void {
  const max = Math.max(1, GAME_CONFIG.TANKS.HP);
  const ratio = Math.min(1, Math.max(0, hp / max));
  const barY = -DISPLAY_HEIGHT / 2 - 10;
  view.hpFill.clear();
  view.hpFill
    .rect(-BAR_WIDTH / 2, barY, BAR_WIDTH * ratio, BAR_HEIGHT)
    .fill(ratio > 0.35 ? PALETTE.status.hpGood : PALETTE.status.hpBad);
}

export function playTankHurt(view: TankView): void {
  view.hurtUntil = performance.now() + HURT_MS;
  view.sprite.tint = 0xff6b6b;
}

export function playTankDeath(fx: Container, x: number, y: number): void {
  for (let i = 0; i < EXPLOSION_COUNT; i += 1) {
    window.setTimeout(() => {
      spawnDeathExplosion(fx, x, y, i);
    }, i * EXPLOSION_STAGGER_MS);
  }
}

export function destroyTankView(view: TankView): void {
  views.delete(view);
  view.root.destroy({ children: true });
}

export function tickTankRigs(now: number): void {
  for (const view of views) {
    if (view.root.destroyed) {
      views.delete(view);
      continue;
    }
    if (view.hurtUntil > 0 && now >= view.hurtUntil) {
      view.hurtUntil = 0;
      view.sprite.tint = 0xffffff;
    }
    const t = Math.min(1, (now - view.slideStart) / INTERP_MS);
    const x = view.fromX + (view.toX - view.fromX) * t;
    const y = view.fromY + (view.toY - view.fromY) * t;
    view.root.position.set(x, y);
    setPlantDepth(view.root, y);
  }
}

function snapTankPose(view: TankView, x: number, y: number, aim: number): void {
  view.x = x;
  view.y = y;
  view.aim = aim;
  view.fromX = x;
  view.fromY = y;
  view.toX = x;
  view.toY = y;
  view.slideStart = performance.now();
  view.root.position.set(x, y);
  view.sprite.rotation = aim + FACING_OFFSET;
  setPlantDepth(view.root, y);
}

function layoutTankSprite(sprite: Sprite): void {
  const texW = Math.max(1, sprite.texture.width);
  const texH = Math.max(1, sprite.texture.height);
  const longSide = Math.max(texW, texH);
  sprite.width = DISPLAY_HEIGHT * (texW / longSide);
  sprite.height = DISPLAY_HEIGHT * (texH / longSide);
}

function spawnDeathExplosion(fx: Container, x: number, y: number, index: number): void {
  const sprite = new Sprite(vfxTexture(VFX_FILES.explosion));
  sprite.anchor.set(0.5);
  sprite.eventMode = "none";
  const tex = Math.max(1, sprite.texture.width, sprite.texture.height);
  const start = 18 + index * 6;
  sprite.width = start;
  sprite.height = start * (sprite.texture.height / tex);
  sprite.position.set(x, y);
  fx.addChild(sprite);
  const started = performance.now();
  const end = 42 + index * 16;
  const tick = (): void => {
    if (sprite.destroyed) {
      return;
    }
    const t = Math.min(1, (performance.now() - started) / EXPLOSION_MS);
    const size = start + (end - start) * t;
    sprite.width = size;
    sprite.height = size * (sprite.texture.height / Math.max(1, sprite.texture.width));
    sprite.alpha = 1 - t * 0.85;
    if (t < 1) {
      window.requestAnimationFrame(tick);
      return;
    }
    sprite.destroy();
  };
  tick();
}
