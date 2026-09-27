import { GAME_CONFIG } from "@zombs/shared";
import { Container, Graphics, Sprite } from "pixi.js";
import { atlasTexture } from "../visualRegistry";

export const PLAYER_RADIUS = GAME_CONFIG.PLAYER.RADIUS;

const BAR_WIDTH = 36;
const BAR_HEIGHT = 5;
const HIGHLIGHT_RADIUS = PLAYER_RADIUS + 6;
const HEAD_OVERLAP = 5;
const BODY_WIDTH = 36;
const HEAD_WIDTH = 42;
const LEG_WIDTH = 10;
/** 0 = right of the shoulder. Positive = up, negative = down. Sprite tilts with this. */
const IDLE_WEAPON_ANGLE_DEG = -45;
/** 1 = sword center at the body-corner distance. Lower pulls in, higher pushes out. */
const WEAPON_REACH = 1;
/** Extra shift in the sword's local space after angle/reach. */
const WEAPON_NUDGE_X = 0;
const WEAPON_NUDGE_Y = 0;
const REST_WEAPON = -(IDLE_WEAPON_ANGLE_DEG * Math.PI) / 180;
const SWING_MS = 180;
const WALK_STEP = 0.014;
const WALK_TRAVEL = 2;
const MOVE_EPS = 0.4;
const HERO_SCALE = 0.75;

const rigs = new Set<PlayerView>();

export type PlayerView = {
  root: Container;
  figure: Container;
  leftLeg: Sprite;
  rightLeg: Sprite;
  weaponMount: Container;
  hpFill: Graphics;
  x: number;
  y: number;
  walkPhase: number;
  movingUntil: number;
  swingUntil: number;
  leftLegRest: { x: number; y: number };
  rightLegRest: { x: number; y: number };
};

export function createPlayerView(sessionId: string): PlayerView {
  const root = new Container();
  const figure = new Container();
  figure.scale.set(HERO_SCALE);

  const highlight = new Graphics();
  highlight.circle(0, 0, HIGHLIGHT_RADIUS).fill({ color: colorFromId(sessionId), alpha: 0.4 });
  root.addChild(highlight);

  const leftLeg = partSprite("hero_leg.png", LEG_WIDTH);
  const rightLeg = partSprite("hero_leg.png", LEG_WIDTH);
  leftLeg.anchor.set(0.5, 0);
  rightLeg.anchor.set(0.5, 0);

  const body = partSprite("hero_body.png", BODY_WIDTH);
  body.anchor.set(0.5);

  const head = partSprite("hero_head.png", HEAD_WIDTH);
  head.anchor.set(0.5);

  const bodyTop = -body.height / 2;
  const bodyBottom = body.height / 2;
  head.position.set(0, bodyTop + HEAD_OVERLAP - head.height / 2);
  const leftLegRest = { x: -3, y: bodyBottom - 6 };
  const rightLegRest = { x: 3, y: bodyBottom - 6 };
  leftLeg.position.set(leftLegRest.x, leftLegRest.y);
  rightLeg.position.set(rightLegRest.x, rightLegRest.y);

  const weaponMount = new Container();
  weaponMount.position.set(0, bodyTop);
  const weapon = partSprite("sword00.png", 19);
  const reach = Math.hypot(body.width / 2, body.height / 2) * WEAPON_REACH;
  weapon.anchor.set(0.5);
  weapon.position.set(reach + WEAPON_NUDGE_X, WEAPON_NUDGE_Y);
  weaponMount.rotation = REST_WEAPON;
  weaponMount.addChild(weapon);

  figure.addChild(leftLeg, rightLeg, body, head, weaponMount);
  root.addChild(figure);

  const barY = head.y - head.height / 2 - 10;
  const hpBg = new Graphics();
  hpBg.rect(-BAR_WIDTH / 2, barY, BAR_WIDTH, BAR_HEIGHT).fill(0x1f2937);
  root.addChild(hpBg);

  const hpFill = new Graphics();
  root.addChild(hpFill);
  setPlayerHealthBar(hpFill, GAME_CONFIG.PLAYER.MAX_HP, GAME_CONFIG.PLAYER.MAX_HP, barY);

  const view: PlayerView = {
    root,
    figure,
    leftLeg,
    rightLeg,
    weaponMount,
    hpFill,
    x: 0,
    y: 0,
    walkPhase: 0,
    movingUntil: 0,
    swingUntil: 0,
    leftLegRest,
    rightLegRest,
  };
  (hpFill as Graphics & { barY?: number }).barY = barY;
  rigs.add(view);
  return view;
}

export function destroyPlayerView(view: PlayerView): void {
  rigs.delete(view);
  view.root.destroy();
}

export function syncPlayerRig(view: PlayerView, x: number, y: number, aim: number): void {
  view.root.position.set(x, y);
  const placed = view.x !== 0 || view.y !== 0;
  const moved = Math.hypot(x - view.x, y - view.y) > MOVE_EPS;
  if (placed && moved) {
    view.movingUntil = performance.now() + 120;
  }
  view.x = x;
  view.y = y;
  const side = Math.cos(aim);
  if (Math.abs(side) > 0.08) {
    const facing = side < 0 ? -1 : 1;
    view.figure.scale.set(facing * HERO_SCALE, HERO_SCALE);
  }
}

export function playPlayerSwingAt(x: number, y: number): void {
  let closest: PlayerView | undefined;
  let closestDist = 24;
  for (const view of rigs) {
    const dist = Math.hypot(view.x - x, view.y - y);
    if (dist < closestDist) {
      closestDist = dist;
      closest = view;
    }
  }
  if (closest) {
    closest.swingUntil = performance.now() + SWING_MS;
  }
}

export function tickPlayerRigs(now: number, deltaMS: number): void {
  for (const view of rigs) {
    if (now < view.movingUntil) {
      view.walkPhase += deltaMS * WALK_STEP;
      const stride = Math.sin(view.walkPhase) * WALK_TRAVEL;
      view.leftLeg.position.set(view.leftLegRest.x + stride, view.leftLegRest.y);
      view.rightLeg.position.set(view.rightLegRest.x - stride, view.rightLegRest.y);
    } else {
      view.leftLeg.position.set(view.leftLegRest.x, view.leftLegRest.y);
      view.rightLeg.position.set(view.rightLegRest.x, view.rightLegRest.y);
    }

    if (view.swingUntil > now) {
      const t = 1 - (view.swingUntil - now) / SWING_MS;
      const arc = Math.sin(t * Math.PI);
      view.weaponMount.rotation = REST_WEAPON - arc * 1.1;
    } else {
      view.weaponMount.rotation = REST_WEAPON;
    }
  }
}

export function setPlayerHealthBar(
  hpFill: Graphics,
  hp: number,
  maxHp: number = GAME_CONFIG.PLAYER.MAX_HP,
  barY?: number,
): void {
  const max = Math.max(1, maxHp);
  const ratio = Math.min(1, Math.max(0, hp / max));
  const y = barY ?? (hpFill as Graphics & { barY?: number }).barY ?? -PLAYER_RADIUS - 12;
  hpFill.clear();
  hpFill
    .rect(-BAR_WIDTH / 2, y, BAR_WIDTH * ratio, BAR_HEIGHT)
    .fill(ratio > 0.35 ? 0x22c55e : 0xef4444);
}

function partSprite(frame: string, displayWidth: number): Sprite {
  const sprite = new Sprite(atlasTexture(frame));
  const texW = Math.max(1, sprite.texture.width);
  const texH = Math.max(1, sprite.texture.height);
  sprite.width = displayWidth;
  sprite.height = displayWidth * (texH / texW);
  return sprite;
}

function colorFromId(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  const hue = Math.abs(hash) % 360;
  return hslToHex(hue, 0.65, 0.55);
}

function hslToHex(h: number, s: number, l: number): number {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = h / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r = 0;
  let g = 0;
  let b = 0;
  if (hp < 1) {
    r = c;
    g = x;
  } else if (hp < 2) {
    r = x;
    g = c;
  } else if (hp < 3) {
    g = c;
    b = x;
  } else if (hp < 4) {
    g = x;
    b = c;
  } else if (hp < 5) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  const m = l - c / 2;
  const toByte = (v: number) => Math.round((v + m) * 255);
  return (toByte(r) << 16) | (toByte(g) << 8) | toByte(b);
}
