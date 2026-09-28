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
const WALK_STEP = 0.0010;
const DOG_WALK_STEP = 0.012;
const MOVE_EPS = 0.4;
const ZOMBIE_SCALE = 0.55;
const TANK_SCALE = 0.88;
const SRC_TO_DISPLAY = BODY_WIDTH / BODY_SRC_W;
const DOG_HEAD_OFFSET = { x: 97, y: 34 };

const rigs = new Set<ZombieView>();

type LegPair = {
  left: Sprite;
  right: Sprite;
  leftRest: { x: number; y: number };
  rightRest: { x: number; y: number };
};

export type ZombieView = {
  root: Container;
  figure: Container;
  scale: number;
  x: number;
  y: number;
  walkPhase: number;
  walkStep: number;
  movingUntil: number;
  legPairs: LegPair[];
};

type ZombieLook = {
  body: string;
  head: string;
  shirt?: string;
  hand?: string;
  tintParts: boolean;
  shirtTint?: number;
  scale: number;
  legTint: number;
  sourceScaleBody: boolean;
  extraLegPair: boolean;
  tintLegs: boolean;
  tiltBackLeg: boolean;
  walkStep: number;
  headOffsetSrc?: { x: number; y: number };
};

export function createZombieView(type = 0, track = true): ZombieView {
  const look = lookForType(type);
  const root = new Container();
  const figure = new Container();
  figure.scale.set(look.scale);

  const body = look.sourceScaleBody ? scaledSprite(look.body) : partSprite(look.body, BODY_WIDTH);
  body.anchor.set(0.5);
  if (look.tintParts) {
    body.tint = PALETTE.zombie.skin;
  }

  const head = look.sourceScaleBody ? scaledSprite(look.head) : partSprite(look.head, HEAD_WIDTH);
  head.anchor.set(0.5);
  if (look.tintParts) {
    head.tint = PALETTE.zombie.skin;
  }

  const bodyTop = -body.height / 2;
  const bodyBottom = body.height / 2;
  if (look.headOffsetSrc) {
    head.position.set(
      look.headOffsetSrc.x * SRC_TO_DISPLAY,
      -look.headOffsetSrc.y * SRC_TO_DISPLAY,
    );
  } else {
    head.position.set(0, bodyTop + HEAD_OVERLAP - head.height / 2);
  }

  const legPairs = makeLegPairs(look, bodyBottom);
  figure.addChild(...legSprites(legPairs), body, head);

  if (look.shirt) {
    const shirt = scaledSprite(look.shirt);
    shirt.anchor.set(0.5, 0);
    shirt.tint = look.shirtTint ?? PALETTE.zombie.shirt;
    shirt.position.set(0, bodyTop);
    figure.addChild(shirt);
  }

  if (look.hand) {
    const hand = scaledSprite(look.hand);
    hand.anchor.set(0, 0.5);
    if (look.tintParts) {
      hand.tint = PALETTE.zombie.skin;
    }
    hand.position.set(HAND_SRC_X * SRC_TO_DISPLAY, bodyTop + HAND_SRC_Y * SRC_TO_DISPLAY);
    figure.addChild(hand);
  }

  root.addChild(figure);

  const view: ZombieView = {
    root,
    figure,
    scale: look.scale,
    x: 0,
    y: 0,
    walkPhase: 0,
    walkStep: look.walkStep,
    movingUntil: 0,
    legPairs,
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
      view.walkPhase += deltaMS * view.walkStep;
      for (const pair of view.legPairs) {
        const mid = (pair.leftRest.x + pair.rightRest.x) / 2;
        const span = (pair.rightRest.x - pair.leftRest.x) / 2;
        const stride = Math.sin(view.walkPhase) * span;
        pair.left.position.set(mid + stride, pair.leftRest.y);
        pair.right.position.set(mid - stride, pair.rightRest.y);
      }
      continue;
    }
    for (const pair of view.legPairs) {
      pair.left.position.set(pair.leftRest.x, pair.leftRest.y);
      pair.right.position.set(pair.rightRest.x, pair.rightRest.y);
    }
  }
}

function lookForType(type: number): ZombieLook {
  if (type === ZombieType.TANK) {
    return {
      body: "zombieTank_body.png",
      shirt: "zombieTank_shirt.png",
      head: "zombieTank_head.png",
      hand: "zombieTank_hand.png",
      tintParts: true,
      shirtTint: PALETTE.zombie.tankShirt,
      scale: TANK_SCALE,
      legTint: PALETTE.zombie.legs,
      sourceScaleBody: false,
      extraLegPair: false,
      tintLegs: true,
      tiltBackLeg: true,
      walkStep: WALK_STEP,
    };
  }
  if (type === ZombieType.SKELETON) {
    return {
      body: "zombieSkeleton_body.png",
      head: "zombieSkeleton_head.png",
      hand: "zombieSkeleton_hand.png",
      tintParts: false,
      scale: ZOMBIE_SCALE,
      legTint: PALETTE.zombie.legs,
      sourceScaleBody: false,
      extraLegPair: false,
      tintLegs: false,
      tiltBackLeg: false,
      walkStep: WALK_STEP,
    };
  }
  if (type === ZombieType.DOG) {
    return {
      body: "zombieDog_body.png",
      head: "zombieDog_head.png",
      tintParts: false,
      scale: ZOMBIE_SCALE,
      legTint: PALETTE.zombie.dogLegs,
      sourceScaleBody: true,
      extraLegPair: true,
      tintLegs: true,
      tiltBackLeg: true,
      walkStep: DOG_WALK_STEP,
      headOffsetSrc: DOG_HEAD_OFFSET,
    };
  }
  return {
    body: "zombieNormal_body.png",
    shirt: "zombieNormal_shirt.png",
    head: "zombieNormal_head.png",
    hand: "zombieNormal_hand.png",
    tintParts: true,
    shirtTint: PALETTE.zombie.shirt,
    scale: ZOMBIE_SCALE,
    legTint: PALETTE.zombie.legs,
    sourceScaleBody: false,
    extraLegPair: false,
    tintLegs: true,
    tiltBackLeg: true,
    walkStep: WALK_STEP,
  };
}

function makeLegPairs(look: ZombieLook, bodyBottom: number): LegPair[] {
  const y = bodyBottom - 6;
  const pairs: LegPair[] = [];
  if (look.extraLegPair) {
    pairs.push(legPair(-12, y, look));
    pairs.push(legPair(10, y, look));
    return pairs;
  }
  pairs.push(legPair(0, y, look));
  return pairs;
}

function legPair(midX: number, y: number, look: ZombieLook): LegPair {
  const left = makeLeg(look, look.tiltBackLeg);
  const right = makeLeg(look, false);
  const leftRest = { x: midX - 5, y };
  const rightRest = { x: midX + 5, y };
  left.position.set(leftRest.x, leftRest.y);
  right.position.set(rightRest.x, rightRest.y);
  return { left, right, leftRest, rightRest };
}

function makeLeg(look: ZombieLook, tilt: boolean): Sprite {
  const leg = partSprite("hero_leg.png", LEG_WIDTH);
  leg.anchor.set(0.5, 0);
  if (tilt) {
    leg.rotation = BACK_LEG_TILT;
  }
  if (look.tintLegs) {
    leg.tint = look.legTint;
  }
  return leg;
}

function legSprites(pairs: LegPair[]): Sprite[] {
  const sprites: Sprite[] = [];
  for (const pair of pairs) {
    sprites.push(pair.left, pair.right);
  }
  return sprites;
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
