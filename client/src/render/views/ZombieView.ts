import { ZombieType, zombieExtent, zombieVisualScale } from "@zombs/shared";
import { Container, Sprite } from "pixi.js";
import { PALETTE } from "../palette";
import { atlasTexture, offsetToPlantBottom } from "../visualRegistry";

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
export const PUKER_SCALE = 0.45;
const SRC_TO_DISPLAY = BODY_WIDTH / BODY_SRC_W;
const DOG_HEAD_OFFSET = { x: 97, y: 34 };
// Cap center vs body center, in the same local space as the 36-wide body.
const BOOMER_CAP_OFFSET = { x: 6, y: 42 };
const FUSE_INFLATE = 0.42;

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
  body: Sprite;
  head: Sprite;
  shirt?: Sprite | undefined;
  scale: number;
  skinTint: number;
  explodes: boolean;
  id: string;
  x: number;
  y: number;
  walkPhase: number;
  walkStep: number;
  movingUntil: number;
  fuseUntil: number;
  fuseDuration: number;
  facing: number;
  legPairs: LegPair[];
  hand?: Sprite | undefined;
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
  skinTint?: number;
  explodes?: boolean;
  tintHand?: boolean;
  cap?: string;
  capTint?: number;
  hood?: string;
  hoodTint?: number;
  headOffsetSrc?: { x: number; y: number };
};

export function createZombieView(type = 0, track = true): ZombieView {
  const look = lookForType(type);
  const root = new Container();
  const figure = new Container();
  figure.scale.set(look.scale);

  const body = look.sourceScaleBody ? scaledSprite(look.body) : partSprite(look.body, BODY_WIDTH);
  body.anchor.set(0.5);
  if (look.skinTint !== undefined) {
    body.tint = look.skinTint;
  } else if (look.tintParts) {
    body.tint = PALETTE.zombie.skin;
  }

  const head = look.sourceScaleBody ? scaledSprite(look.head) : partSprite(look.head, HEAD_WIDTH);
  head.anchor.set(0.5);
  if (look.skinTint !== undefined) {
    head.tint = look.skinTint;
  } else if (look.tintParts) {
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
  figure.addChild(...legSprites(legPairs), body);

  let shirt: Sprite | undefined;
  if (look.shirt) {
    shirt = scaledSprite(look.shirt);
    shirt.anchor.set(0.5, 0);
    if (look.shirtTint !== undefined) {
      shirt.tint = look.shirtTint;
    }
    shirt.position.set(0, bodyTop);
    figure.addChild(shirt);
  }

  let hand: Sprite | undefined;
  if (look.hand) {
    hand = scaledSprite(look.hand);
    hand.anchor.set(0, 0.5);
    if (look.tintHand !== false) {
      if (look.skinTint !== undefined) {
        hand.tint = look.skinTint;
      } else if (look.tintParts) {
        hand.tint = PALETTE.zombie.skin;
      }
    }
    hand.position.set(HAND_SRC_X * SRC_TO_DISPLAY, bodyTop + HAND_SRC_Y * SRC_TO_DISPLAY);
    if (!look.hood) {
      figure.addChild(hand);
    }
  }

  figure.addChild(head);

  if (look.hood) {
    const hood = scaledSprite(look.hood);
    hood.anchor.set(0.5, 0);
    if (look.hoodTint !== undefined) {
      hood.tint = look.hoodTint;
    }
    hood.position.set(head.x, head.y - head.height / 2);
    figure.addChild(hood);
    if (hand) {
      figure.addChild(hand);
    }
  }

  if (look.cap) {
    const cap = scaledSprite(look.cap);
    cap.anchor.set(0.5);
    if (look.capTint !== undefined) {
      cap.tint = look.capTint;
    }
    cap.position.set(body.x + BOOMER_CAP_OFFSET.x, body.y - BOOMER_CAP_OFFSET.y);
    figure.addChild(cap);
  }

  let footLocal = 0;
  for (const pair of legPairs) {
    footLocal = Math.max(footLocal, pair.left.y + pair.left.height, pair.right.y + pair.right.height);
  }
  figure.position.set(
    0,
    offsetToPlantBottom(footLocal, look.scale, zombieExtent(type)),
  );
  root.addChild(figure);

  const view: ZombieView = {
    root,
    figure,
    body,
    head,
    shirt,
    scale: look.scale,
    skinTint: look.skinTint ?? (look.tintParts ? PALETTE.zombie.skin : 0xffffff),
    explodes: Boolean(look.explodes),
    id: "",
    x: 0,
    y: 0,
    walkPhase: 0,
    walkStep: look.walkStep,
    movingUntil: 0,
    fuseUntil: 0,
    fuseDuration: 800,
    facing: 1,
    legPairs,
    hand,
  };
  if (track) {
    rigs.add(view);
  }
  return view;
}

export function setZombieViewId(view: ZombieView, id: string): void {
  view.id = id;
}

export function pukeOriginWorld(id: string, fromHandTopRight = false): { x: number; y: number } | undefined {
  for (const view of rigs) {
    if (view.id !== id) {
      continue;
    }
    const sx = view.figure.scale.x;
    const sy = view.figure.scale.y;
    if (view.hand) {
      const localY = fromHandTopRight ? view.hand.y - view.hand.height * 0.5 : view.hand.y;
      return {
        x: view.root.x + (view.hand.x + view.hand.width) * sx,
        y: view.root.y + view.figure.y + localY * sy,
      };
    }
    return {
      x: view.root.x + (view.head.x + view.head.width * 0.5) * sx,
      y: view.root.y + view.figure.y + view.head.y * sy,
    };
  }
  return undefined;
}

export function faceZombieToward(id: string, x: number, y: number): void {
  for (const view of rigs) {
    if (view.id !== id) {
      continue;
    }
    const dx = x - view.x;
    if (Math.abs(dx) > 0.08) {
      const facing = dx < 0 ? -1 : 1;
      view.facing = facing;
      view.figure.scale.set(facing * view.scale, view.scale);
    }
    return;
  }
}

export function beginBoomerFuse(id: string, durationMs = 800): void {
  for (const view of rigs) {
    if (view.id !== id) {
      continue;
    }
    startFuse(view, durationMs);
    return;
  }
}

export function playBoomerDeath(view: ZombieView, durationMs = 800): void {
  startFuse(view, durationMs);
  window.setTimeout(() => {
    if (!view.root.destroyed) {
      destroyZombieView(view);
    }
  }, durationMs);
}

function startFuse(view: ZombieView, durationMs: number): void {
  view.fuseDuration = durationMs;
  view.fuseUntil = performance.now() + durationMs;
  view.movingUntil = 0;
}

export function destroyZombieView(view: ZombieView): void {
  rigs.delete(view);
  if (!view.root.destroyed) {
    view.root.destroy();
  }
}

export function syncZombieRig(view: ZombieView, x: number, y: number): void {
  view.root.position.set(x, y);
  if (view.fuseUntil > 0) {
    view.x = x;
    view.y = y;
    return;
  }
  const placed = view.x !== 0 || view.y !== 0;
  const dx = x - view.x;
  const dy = y - view.y;
  const moved = Math.hypot(dx, dy) > MOVE_EPS;
  if (placed && moved) {
    view.movingUntil = performance.now() + 120;
    if (Math.abs(dx) > 0.08) {
      const facing = dx < 0 ? -1 : 1;
      view.facing = facing;
      view.figure.scale.set(facing * view.scale, view.scale);
    }
  }
  view.x = x;
  view.y = y;
}

export function tickZombieRigs(now: number, deltaMS: number): void {
  for (const view of rigs) {
    if (view.fuseUntil > 0) {
      const elapsed = view.fuseDuration - Math.max(0, view.fuseUntil - now);
      const t = Math.min(1, Math.max(0, elapsed / Math.max(1, view.fuseDuration)));
      const inflateT = Math.min(1, t / 0.6);
      const extra = 1 + FUSE_INFLATE * inflateT;
      view.figure.scale.set(view.facing * view.scale * extra, view.scale * extra);
      if (t > 0.55) {
        const blink = t >= 1 || Math.sin(elapsed * 0.04) > 0;
        const tint = blink ? PALETTE.zombie.boomerBlink : view.skinTint;
        view.body.tint = tint;
        view.head.tint = tint;
      }
      continue;
    }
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
  if (type === ZombieType.TANK || type === ZombieType.BIGTANK) {
    return {
      body: "zombieTank_body.png",
      shirt: "zombieTank_shirt.png",
      head: "zombieTank_head.png",
      hand: "zombieTank_hand.png",
      tintParts: true,
      shirtTint: PALETTE.zombie.tankShirt,
      scale: zombieVisualScale(type),
      legTint: PALETTE.zombie.legs,
      sourceScaleBody: false,
      extraLegPair: false,
      tintLegs: true,
      tiltBackLeg: true,
      walkStep: WALK_STEP,
    };
  }
  if (type === ZombieType.WARLOCK) {
    return {
      body: "zombieNormal_body.png",
      shirt: "zombieWarlock_tunic.png",
      head: "zombieWarlock_head.png",
      hand: "zombieWarlock_hand.png",
      hood: "zombieWarlock_hood.png",
      hoodTint: PALETTE.zombie.warlockCloth,
      tintParts: true,
      skinTint: PALETTE.zombie.warlockSkin,
      shirtTint: PALETTE.zombie.warlockCloth,
      scale: zombieVisualScale(type),
      legTint: PALETTE.zombie.warlockSkin,
      sourceScaleBody: false,
      extraLegPair: false,
      tintLegs: true,
      tiltBackLeg: true,
      walkStep: WALK_STEP,
      tintHand: false,
    };
  }
  if (type === ZombieType.PUKER) {
    return {
      body: "zombieNormal_body.png",
      shirt: "zombiePuker_shirt.png",
      head: "zombiePuker_head.png",
      hand: "zombieNormal_hand.png",
      tintParts: true,
      skinTint: PALETTE.zombie.pukerSkin,
      shirtTint: PALETTE.zombie.pukerShirt,
      scale: zombieVisualScale(type),
      legTint: PALETTE.zombie.pukerSkin,
      sourceScaleBody: false,
      extraLegPair: false,
      tintLegs: true,
      tiltBackLeg: true,
      walkStep: WALK_STEP,
    };
  }
  if (type === ZombieType.BOOMER) {
    return {
      body: "zombieBoomer_body.png",
      shirt: "zombieBoomer_shirt.png",
      head: "zombieBoomer_head.png",
      hand: "zombieNormal_hand.png",
      cap: "zombieBoomer_cap.png",
      capTint: PALETTE.zombie.boomerCap,
      shirtTint: PALETTE.zombie.boomerCap,
      tintParts: true,
      skinTint: PALETTE.zombie.skin,
      scale: zombieVisualScale(type),
      legTint: PALETTE.zombie.skin,
      sourceScaleBody: true,
      extraLegPair: false,
      tintLegs: true,
      tiltBackLeg: true,
      walkStep: WALK_STEP,
      explodes: true,
    };
  }
  if (type === ZombieType.SKELETON) {
    return {
      body: "zombieSkeleton_body.png",
      head: "zombieSkeleton_head.png",
      hand: "zombieSkeleton_hand.png",
      tintParts: false,
      scale: zombieVisualScale(type),
      legTint: PALETTE.zombie.legs,
      sourceScaleBody: false,
      extraLegPair: false,
      tintLegs: false,
      tiltBackLeg: false,
      walkStep: WALK_STEP,
    };
  }
  if (type === ZombieType.DOG || type === ZombieType.BIGDOG) {
    return {
      body: "zombieDog_body.png",
      head: "zombieDog_head.png",
      tintParts: false,
      scale: zombieVisualScale(type),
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
    scale: zombieVisualScale(type),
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
