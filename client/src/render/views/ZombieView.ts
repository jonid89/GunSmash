import { ZombieType } from "@zombs/shared";
import { Container, Sprite } from "pixi.js";
import { PALETTE } from "../palette";
import { atlasTexture } from "../visualRegistry";

const HEAD_OVERLAP = 5;
const BODY_WIDTH = 36;
const HEAD_WIDTH = 42;
const LEG_WIDTH = 10;
const BODY_SRC_W = 122;
const HAND_SRC_X = 22;
const HAND_SRC_Y = 27;
const BACK_LEG_TILT = (15 * Math.PI) / 180;
const WALK_STEP = 0.0035;
const MOVE_EPS = 0.4;
const ZOMBIE_SCALE = 0.55;
const TANK_SCALE = 0.88;
const SRC_TO_DISPLAY = BODY_WIDTH / BODY_SRC_W;

const rigs = new Set<ZombieView>();

export type ZombieView = {
  root: Container;
  figure: Container;
  leftLeg: Sprite;
  rightLeg: Sprite;
  scale: number;
  x: number;
  y: number;
  walkPhase: number;
  movingUntil: number;
  leftLegRest: { x: number; y: number };
  rightLegRest: { x: number; y: number };
};

export function createZombieView(type = 0, track = true): ZombieView {
  const look = lookForType(type);
  const root = new Container();
  const figure = new Container();
  figure.scale.set(look.scale);

  const leftLeg = partSprite("hero_leg.png", LEG_WIDTH);
  const rightLeg = partSprite("hero_leg.png", LEG_WIDTH);
  leftLeg.anchor.set(0.5, 0);
  rightLeg.anchor.set(0.5, 0);
  leftLeg.rotation = BACK_LEG_TILT;
  leftLeg.tint = PALETTE.zombie.legs;
  rightLeg.tint = PALETTE.zombie.legs;

  const body = partSprite(look.body, BODY_WIDTH);
  body.anchor.set(0.5);
  body.tint = PALETTE.zombie.skin;

  const shirt = scaledSprite(look.shirt);
  shirt.anchor.set(0.5, 0);
  shirt.tint = look.shirtTint;

  const head = partSprite(look.head, HEAD_WIDTH);
  head.anchor.set(0.5);
  head.tint = PALETTE.zombie.skin;

  const hand = scaledSprite(look.hand);
  hand.anchor.set(0, 0.5);
  hand.tint = PALETTE.zombie.skin;

  const bodyTop = -body.height / 2;
  const bodyBottom = body.height / 2;
  shirt.position.set(0, bodyTop);
  head.position.set(0, bodyTop + HEAD_OVERLAP - head.height / 2);
  hand.position.set(HAND_SRC_X * SRC_TO_DISPLAY, bodyTop + HAND_SRC_Y * SRC_TO_DISPLAY);

  const leftLegRest = { x: -5, y: bodyBottom - 6 };
  const rightLegRest = { x: 5, y: bodyBottom - 6 };
  leftLeg.position.set(leftLegRest.x, leftLegRest.y);
  rightLeg.position.set(rightLegRest.x, rightLegRest.y);

  figure.addChild(leftLeg, rightLeg, body, head, shirt, hand);
  root.addChild(figure);

  const view: ZombieView = {
    root,
    figure,
    leftLeg,
    rightLeg,
    scale: look.scale,
    x: 0,
    y: 0,
    walkPhase: 0,
    movingUntil: 0,
    leftLegRest,
    rightLegRest,
  };
  if (track) {
    rigs.add(view);
  }
  return view;
}

export function destroyZombieView(view: ZombieView): void {
  rigs.delete(view);
  view.root.destroy();
}

export function syncZombieRig(view: ZombieView, x: number, y: number): void {
  view.root.position.set(x, y);
  const placed = view.x !== 0 || view.y !== 0;
  const dx = x - view.x;
  const dy = y - view.y;
  const moved = Math.hypot(dx, dy) > MOVE_EPS;
  if (placed && moved) {
    view.movingUntil = performance.now() + 120;
    if (Math.abs(dx) > 0.08) {
      const facing = dx < 0 ? -1 : 1;
      view.figure.scale.set(facing * view.scale, view.scale);
    }
  }
  view.x = x;
  view.y = y;
}

export function tickZombieRigs(now: number, deltaMS: number): void {
  for (const view of rigs) {
    if (now < view.movingUntil) {
      view.walkPhase += deltaMS * WALK_STEP;
      const mid = (view.leftLegRest.x + view.rightLegRest.x) / 2;
      const span = (view.rightLegRest.x - view.leftLegRest.x) / 2;
      const stride = Math.sin(view.walkPhase) * span;
      view.leftLeg.position.set(mid + stride, view.leftLegRest.y);
      view.rightLeg.position.set(mid - stride, view.rightLegRest.y);
      continue;
    }
    view.leftLeg.position.set(view.leftLegRest.x, view.leftLegRest.y);
    view.rightLeg.position.set(view.rightLegRest.x, view.rightLegRest.y);
  }
}

function lookForType(type: number): {
  body: string;
  shirt: string;
  head: string;
  hand: string;
  shirtTint: number;
  scale: number;
} {
  if (type === ZombieType.TANK) {
    return {
      body: "zombie02_body.png",
      shirt: "zombie02_shirt.png",
      head: "zombie02_head.png",
      hand: "zombie02_hand.png",
      shirtTint: PALETTE.zombie.tankShirt,
      scale: TANK_SCALE,
    };
  }
  return {
    body: "zombie00_body.png",
    shirt: "zombie00_shirt.png",
    head: "zombie00_head.png",
    hand: "zombie00_hand.png",
    shirtTint: PALETTE.zombie.shirt,
    scale: ZOMBIE_SCALE,
  };
}

function partSprite(frame: string, displayWidth: number): Sprite {
  const sprite = new Sprite(atlasTexture(frame));
  const texW = Math.max(1, sprite.texture.width);
  const texH = Math.max(1, sprite.texture.height);
  sprite.width = displayWidth;
  sprite.height = displayWidth * (texH / texW);
  return sprite;
}

function scaledSprite(frame: string): Sprite {
  const sprite = new Sprite(atlasTexture(frame));
  sprite.width = sprite.texture.width * SRC_TO_DISPLAY;
  sprite.height = sprite.texture.height * SRC_TO_DISPLAY;
  return sprite;
}
