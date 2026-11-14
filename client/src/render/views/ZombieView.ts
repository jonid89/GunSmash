import { getHurtbox, ZombieType, zombieExtent, zombieRadius, zombieVisualScale } from "@nomadfort/shared";
import { Container, Sprite } from "pixi.js";
import { PALETTE, mixRgb } from "../palette";
import { setPlantDepth } from "../depth";
import { makeGroundShadow } from "../groundShadow";
import { atlasTexture, offsetToPlantBottom } from "../visualRegistry";
import { KNOCK_DIST, KNOCK_MS, spawnKnockDust } from "../knockVfx";

const HEAD_OVERLAP = 5;
const BODY_WIDTH = 36;
const HEAD_WIDTH = 42;
const LEG_INSET = 5;
const LEG_STRIDE = 5;
const WALK_HOLD_MS = 120;
const BODY_SRC_W = 122;
const BACK_LEG_TILT = (15 * Math.PI) / 180;
const WALK_STEP = 0.0014;
const DOG_WALK_STEP = 0.012;
const MOVE_EPS = 0.4;
export const PUKER_SCALE = 0.45;
const SRC_TO_DISPLAY = BODY_WIDTH / BODY_SRC_W;
const HAND_WALK_ROT = 0.42;
const HEAD_WALK_X = 3.3;
const HEAD_WALK_FREQ = 3.4;
const DOG_HEAD_WALK_FREQ = 0.35;
const HEAD_ATTACK_ROT = 0.09;
const HEAD_ATTACK_SPEED = 0.0065;
const ATTACK_HAND_X = 4.5;
const WARLOCK_SWING_ROT = 0.12;
const SKELETON_SWING_ROT = 0.32;
const ATTACK_MS = 720;
const FUSE_INFLATE = 0.42;
const DEATH_FALL_MS = 560;
const DEATH_FALL_Y = 22;
const DEATH_SPLASH_UNIT = 0.32 / 3;

const rigs = new Set<ZombieView>();
const ANIM_RANGE_SQ = 1100 * 1100;
const INTERP_MS = 55;
let animFocusX = 0;
let animFocusY = 0;

type LegPair = {
  left: Sprite;
  right: Sprite;
  leftRest: { x: number; y: number };
  rightRest: { x: number; y: number };
  step: number;
};

export type ZombieView = {
  root: Container;
  figure: Container;
  body: Sprite;
  head: Sprite;
  headMount: Container;
  shirt?: Sprite | undefined;
  scale: number;
  skinTint: number;
  explodes: boolean;
  plantExtent: number;
  type: number;
  id: string;
  x: number;
  y: number;
  walkPhase: number;
  walkStep: number;
  headWalkFreq: number;
  animOffset: number;
  animRate: number;
  movingUntil: number;
  attackUntil: number;
  fuseUntil: number;
  fuseDuration: number;
  facing: number;
  legPairs: LegPair[];
  hand?: Sprite | undefined;
  hat?: Sprite | undefined;
  handWalkRot: number;
  handRest: { x: number; y: number };
  headMountRest: { x: number; y: number };
  handAttack: "thrust" | "swing" | "none";
  swingRot: number;
  deathSplash: boolean;
  hurtGen: number;
  slideFromX: number;
  slideFromY: number;
  slideToX: number;
  slideToY: number;
  slideStart: number;
  slideMs: number;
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
  headWalkFreq?: number;
  skinTint?: number;
  explodes?: boolean;
  tintHand?: boolean;
  hat?: string;
  hatTint?: number;
  hood?: string;
  hoodTint?: number;
  headOnBodyRightFromTop?: number;
  fitCapsuleHeight?: boolean;
  legInset?: number;
  legDrop?: number;
  handAttack?: "thrust" | "swing" | "none";
  swingRot?: number;
  deathSplash?: boolean;
  leg?: string;
  bodyLift?: number;
  headOverlap?: number;
  handWalkRot?: number;
  handAnchorY?: number;
  shirtBottomAtFeet?: boolean;
  headTopAtCapsule?: boolean;
};

export function createZombieView(type = 0, track = true): ZombieView {
  const look = lookForType(type);
  const root = new Container();
  const figure = new Container();
  figure.scale.set(look.scale);

  const body = look.fitCapsuleHeight
    ? fitSpriteHeight(look.body, (2 * zombieRadius(type)) / Math.max(0.001, look.scale))
    : look.sourceScaleBody
      ? scaledSprite(look.body)
      : partSprite(look.body, BODY_WIDTH);
  body.anchor.set(0.5);
  body.position.y = -(look.bodyLift ?? 0);
  const bodyScale = body.width / Math.max(1, body.texture.width);
  if (look.skinTint !== undefined) {
    body.tint = look.skinTint;
  } else if (look.tintParts) {
    body.tint = PALETTE.zombie.skin;
  }

  const head = look.fitCapsuleHeight
    ? scaledPart(look.head, bodyScale)
    : look.sourceScaleBody
      ? scaledSprite(look.head)
      : partSprite(look.head, HEAD_WIDTH);
  head.anchor.set(0, 1);
  if (look.skinTint !== undefined) {
    head.tint = look.skinTint;
  } else if (look.tintParts) {
    head.tint = PALETTE.zombie.skin;
  }

  const bodyTop = body.y - body.height / 2;
  const bodyBottom = body.height / 2;
  const hipScale = body.width / BODY_WIDTH;
  let headCenterX = 0;
  let headCenterY = bodyTop + (look.headOverlap ?? HEAD_OVERLAP) * hipScale - head.height / 2;
  if (look.headOnBodyRightFromTop !== undefined) {
    headCenterX = body.width / 2;
    headCenterY = bodyTop + body.height * look.headOnBodyRightFromTop;
  }
  const headMountRest = {
    x: headCenterX - head.width / 2,
    y: headCenterY + head.height / 2,
  };
  const headMount = new Container();
  headMount.position.set(headMountRest.x, headMountRest.y);
  head.position.set(0, 0);
  headMount.addChild(head);

  const legPairs = makeLegPairs(look, bodyBottom, bodyScale, hipScale);
  figure.addChild(...legSprites(legPairs), body);

  let shirt: Sprite | undefined;
  if (look.shirt) {
    shirt = new Sprite(atlasTexture(look.shirt));
    fitSpriteWidth(shirt, body.width);
    shirt.anchor.set(0.5, 0);
    if (look.shirtTint !== undefined) {
      shirt.tint = look.shirtTint;
    }
    shirt.position.set(0, bodyTop);
    figure.addChild(shirt);
  }

  let hand: Sprite | undefined;
  const handRest = { x: body.width / 2, y: headMountRest.y };
  if (look.hand) {
    hand = new Sprite(atlasTexture(look.hand));
    scaleSprite(hand, bodyScale);
    hand.anchor.set(0.5, look.handAnchorY ?? 0);
    if (look.tintHand !== false) {
      if (look.skinTint !== undefined) {
        hand.tint = look.skinTint;
      } else if (look.tintParts) {
        hand.tint = PALETTE.zombie.skin;
      }
    }
    hand.roundPixels = false;
    hand.position.set(handRest.x, handRest.y);
  }

  figure.addChild(headMount);

  if (look.hood) {
    const hood = new Sprite(atlasTexture(look.hood));
    scaleSprite(hood, head.width / Math.max(1, head.texture.width));
    hood.anchor.set(0.5);
    if (look.hoodTint !== undefined) {
      hood.tint = look.hoodTint;
    }
    hood.position.set(head.width / 2, -head.height / 2);
    headMount.addChild(hood);
  }

  let hat: Sprite | undefined;
  if (look.hat) {
    hat = new Sprite(atlasTexture(look.hat));
    scaleSprite(hat, head.width / Math.max(1, head.texture.width));
    hat.anchor.set(0);
    if (look.hatTint !== undefined) {
      hat.tint = look.hatTint;
    }
    hat.position.set(0, -head.height);
    headMount.addChild(hat);
  }

  if (hand) {
    figure.addChild(hand);
  }

  let footLocal = 0;
  for (const pair of legPairs) {
    footLocal = Math.max(footLocal, pair.left.y + pair.left.height, pair.right.y + pair.right.height);
  }
  if (shirt && look.shirtBottomAtFeet) {
    const span = Math.max(1, footLocal - bodyTop);
    const texW = Math.max(1, shirt.texture.width);
    const texH = Math.max(1, shirt.texture.height);
    shirt.height = span;
    shirt.width = span * (texW / texH);
    shirt.anchor.set(0.5, 1);
    shirt.position.set(0, footLocal);
  }
  if (look.headTopAtCapsule) {
    const hurt = getHurtbox(0, 0, type);
    const topWorld = hurt.axis === "x" ? hurt.y - hurt.radius : hurt.y - hurt.radius - hurt.halfLen;
    const figY = offsetToPlantBottom(footLocal, look.scale, zombieExtent(type));
    const capTopLocal = (topWorld - figY) / Math.max(0.001, look.scale);
    headMountRest.x = -head.width / 2;
    headMountRest.y = capTopLocal + head.height;
    headMount.position.set(headMountRest.x, headMountRest.y);
    handRest.y = headMountRest.y;
    if (hand) {
      hand.position.set(handRest.x, handRest.y);
    }
  }
  figure.position.set(
    0,
    offsetToPlantBottom(footLocal, look.scale, zombieExtent(type)),
  );
  root.addChild(makeGroundShadow(body.width * look.scale, zombieExtent(type)), figure);

  const view: ZombieView = {
    root,
    figure,
    body,
    head,
    headMount,
    shirt,
    scale: look.scale,
    skinTint: look.skinTint ?? (look.tintParts ? PALETTE.zombie.skin : 0xffffff),
    explodes: Boolean(look.explodes),
    plantExtent: zombieExtent(type),
    type,
    id: "",
    x: 0,
    y: 0,
    walkPhase: Math.random() * Math.PI * 2,
    walkStep: look.walkStep,
    headWalkFreq: look.headWalkFreq ?? HEAD_WALK_FREQ,
    animOffset: Math.random() * Math.PI * 2,
    animRate: 0.82 + Math.random() * 0.36,
    movingUntil: 0,
    attackUntil: 0,
    fuseUntil: 0,
    fuseDuration: 800,
    facing: 1,
    legPairs,
    hand,
    hat,
    handWalkRot: look.handWalkRot ?? HAND_WALK_ROT,
    handRest,
    headMountRest,
    handAttack: look.handAttack ?? (look.hand ? "thrust" : "none"),
    swingRot: look.swingRot ?? WARLOCK_SWING_ROT,
    deathSplash: look.deathSplash !== false,
    hurtGen: 0,
    slideFromX: 0,
    slideFromY: 0,
    slideToX: 0,
    slideToY: 0,
    slideStart: 0,
    slideMs: 0,
  };
  if (track) {
    rigs.add(view);
  }
  return view;
}

export function playZombieHurt(view: ZombieView): void {
  if (view.body.destroyed) {
    return;
  }
  view.hurtGen += 1;
  const gen = view.hurtGen;
  const flash = mixRgb(view.skinTint, PALETTE.status.hpBad, 0.38);
  view.body.tint = flash;
  view.head.tint = flash;
  if (view.hand) {
    view.hand.tint = flash;
  }
  window.setTimeout(() => {
    if (view.body.destroyed || view.hurtGen !== gen) {
      return;
    }
    view.body.tint = view.skinTint;
    view.head.tint = view.skinTint;
    if (view.hand) {
      view.hand.tint = view.skinTint;
    }
  }, 140);
}

export function setZombieViewId(view: ZombieView, id: string): void {
  view.id = id;
  const h = hashId(id);
  view.animOffset = ((h % 1024) / 1024) * Math.PI * 2;
  view.animRate = 0.55 + ((h >>> 10) % 100) / 100 * 0.95;
  view.walkPhase = ((h >>> 4) % 1024) / 1024 * Math.PI * 2;
}

function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function pukeOriginWorld(id: string, fromHandTopRight = false): { x: number; y: number } | undefined {
  for (const view of rigs) {
    if (view.id !== id) {
      continue;
    }
    const sx = view.figure.scale.x;
    const sy = view.figure.scale.y;
    if (view.hand) {
      const hand = view.hand;
      const localX = hand.x + (1 - hand.anchor.x) * hand.width;
      const localY = fromHandTopRight
        ? hand.y - hand.anchor.y * hand.height
        : hand.y + (0.5 - hand.anchor.y) * hand.height;
      return {
        x: view.root.x + localX * sx,
        y: view.root.y + view.figure.y + localY * sy,
      };
    }
    return {
      x: view.root.x + (view.headMount.x + view.head.width) * sx,
      y: view.root.y + view.figure.y + (view.headMount.y - view.head.height * 0.5) * sy,
    };
  }
  return undefined;
}

export function beginZombieAttack(id: string, durationMs = ATTACK_MS): void {
  for (const view of rigs) {
    if (view.id !== id) {
      continue;
    }
    view.attackUntil = performance.now() + durationMs;
    return;
  }
}

export function beginNearbyZombieAttacks(x: number, y: number, radius = 56): void {
  const now = performance.now();
  for (const view of rigs) {
    if (Math.hypot(view.x - x, view.y - y) > radius) {
      continue;
    }
    view.attackUntil = now + ATTACK_MS;
  }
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

export function playZombieDeath(view: ZombieView, fx: Container): void {
  const splash = view.deathSplash ? new Sprite(atlasTexture("zombiePuker_puke.png")) : undefined;
  if (splash) {
    const texW = Math.max(1, splash.texture.width);
    const texH = Math.max(1, splash.texture.height);
    const unit = DEATH_SPLASH_UNIT;
    splash.anchor.set(0.5);
    splash.tint = PALETTE.fx.deathSplash;
    splash.width = Math.max(28, texW * unit);
    splash.height = Math.max(28, texW * unit) * (texH / texW);
    splash.position.set(view.x, view.y);
    splash.alpha = 0.95;
    fx.addChild(splash);
  }

  const sx = view.figure.scale.x;
  const sy = view.figure.scale.y;
  const fall = new Container();
  fall.position.set(
    view.root.x + view.headMount.x * sx,
    view.root.y + view.figure.y + view.headMount.y * sy,
  );
  fall.scale.set(sx, sy);
  const startRot = view.headMount.rotation;
  view.headMount.position.set(0, 0);
  fall.addChild(view.headMount);
  fx.addChild(fall);

  const fallX = fall.x;
  const fallY = fall.y;
  const started = performance.now();
  const tick = (): void => {
    if ((!splash || splash.destroyed) && fall.destroyed) {
      return;
    }
    const t = Math.min(1, (performance.now() - started) / DEATH_FALL_MS);
    if (splash && !splash.destroyed) {
      splash.alpha = 0.95 * (1 - t);
      if (t >= 1) {
        splash.destroy();
      }
    }
    if (!fall.destroyed) {
      fall.alpha = 1 - t;
      fall.rotation = startRot + t * 0.85 * Math.sign(sx || 1);
      fall.position.set(fallX, fallY + t * DEATH_FALL_Y);
      if (t >= 1) {
        fall.destroy();
      }
    }
    if (t < 1) {
      window.requestAnimationFrame(tick);
    }
  };
  tick();
  destroyZombieView(view);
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

export function syncZombieRig(view: ZombieView, x: number, y: number, fx?: Container): void {
  if (view.fuseUntil > 0) {
    snapZombiePose(view, x, y);
    return;
  }
  const fromX = view.root.x;
  const fromY = view.root.y;
  const placed = view.x !== 0 || view.y !== 0;
  const dx = x - fromX;
  const dy = y - fromY;
  const dist = Math.hypot(dx, dy);
  if (!placed || dist <= MOVE_EPS) {
    snapZombiePose(view, x, y);
    return;
  }
  const far =
    (fromX - animFocusX) * (fromX - animFocusX) + (fromY - animFocusY) * (fromY - animFocusY) >
    ANIM_RANGE_SQ;
  if (far && dist <= KNOCK_DIST) {
    snapZombiePose(view, x, y);
    view.movingUntil = performance.now() + WALK_HOLD_MS;
    return;
  }
  const now = performance.now();
  const knock = dist > KNOCK_DIST;
  view.slideFromX = fromX;
  view.slideFromY = fromY;
  view.slideToX = x;
  view.slideToY = y;
  view.slideStart = now;
  view.slideMs = knock ? KNOCK_MS : INTERP_MS;
  view.movingUntil = now + Math.max(view.slideMs, WALK_HOLD_MS);
  if (Math.abs(dx) > 0.08) {
    const facing = dx < 0 ? -1 : 1;
    view.facing = facing;
    view.figure.scale.set(facing * view.scale, view.scale);
  }
  if (knock && !far && fx) {
    spawnKnockDust(fx, fromX, fromY, dx / dist, dy / dist);
  }
}

export function setZombieAnimFocus(x: number, y: number): void {
  animFocusX = x;
  animFocusY = y;
}

function snapZombiePose(view: ZombieView, x: number, y: number): void {
  view.slideMs = 0;
  view.x = x;
  view.y = y;
  view.root.position.set(x, y);
  setPlantDepth(view.root, y + view.plantExtent);
}

function advanceZombieSlide(view: ZombieView, now: number): void {
  if (view.slideMs <= 0) {
    return;
  }
  const t = Math.min(1, (now - view.slideStart) / view.slideMs);
  const u = t * t * (3 - 2 * t);
  const x = view.slideFromX + (view.slideToX - view.slideFromX) * u;
  const y = view.slideFromY + (view.slideToY - view.slideFromY) * u;
  view.x = x;
  view.y = y;
  view.root.position.set(x, y);
  setPlantDepth(view.root, y + view.plantExtent);
  if (t >= 1) {
    view.slideMs = 0;
    view.x = view.slideToX;
    view.y = view.slideToY;
  }
}

export function tickZombieRigs(now: number, deltaMS: number): void {
  for (const view of rigs) {
    advanceZombieSlide(view, now);
    const dx = view.x - animFocusX;
    const dy = view.y - animFocusY;
    const far = dx * dx + dy * dy > ANIM_RANGE_SQ;
    if (far && now >= view.attackUntil && view.fuseUntil <= 0) {
      continue;
    }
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
        const stride = Math.sin(view.walkPhase) * pair.step;
        pair.left.position.set(mid + stride, pair.leftRest.y);
        pair.right.position.set(mid - stride, pair.rightRest.y);
      }
    } else {
      for (const pair of view.legPairs) {
        pair.left.position.set(pair.leftRest.x, pair.leftRest.y);
        pair.right.position.set(pair.rightRest.x, pair.rightRest.y);
      }
    }
    poseZombieUpper(view, now);
  }
}

function poseZombieUpper(view: ZombieView, now: number): void {
  const moving = now < view.movingUntil;
  const attacking = now < view.attackUntil;
  const walkBob = Math.sin(view.walkPhase);
  const headWalk = Math.max(0, Math.sin(view.walkPhase * view.headWalkFreq));
  const attackClock = now + (view.animOffset / (Math.PI * 2)) * 2200;
  const attackWave = Math.sin(attackClock * HEAD_ATTACK_SPEED * view.animRate);
  const swingWave = Math.sin(attackClock * 0.006 * view.animRate + view.animOffset);
  view.headMount.rotation = attacking ? attackWave * HEAD_ATTACK_ROT : 0;
  view.headMount.position.set(
    view.headMountRest.x + (moving ? headWalk * HEAD_WALK_X : 0),
    view.headMountRest.y,
  );

  const hand = view.hand;
  if (!hand) {
    return;
  }
  if (attacking && view.handAttack === "thrust") {
    hand.rotation = 0;
    hand.position.set(view.handRest.x + ATTACK_HAND_X, view.handRest.y);
    return;
  }
  if (attacking && view.handAttack === "swing") {
    hand.rotation = swingWave * view.swingRot;
    hand.position.set(view.handRest.x, view.handRest.y);
    return;
  }
  hand.position.set(view.handRest.x, view.handRest.y);
  hand.rotation = moving ? walkBob * view.handWalkRot : 0;
}

function lookForType(type: number): ZombieLook {
  if (type === ZombieType.TANK || type === ZombieType.BIGTANK) {
    return {
      body: "zombieTank_body.png",
      shirt: "zombieTank_shirt.png",
      head: "zombieTank_head.png",
      hand: "zombieTank_hand.png",
      tintParts: true,
      scale: zombieVisualScale(type),
      legTint: PALETTE.zombie.legs,
      sourceScaleBody: false,
      extraLegPair: false,
      tintLegs: true,
      tiltBackLeg: true,
      walkStep: WALK_STEP,
      leg: "zombieTank_leg.png",
    };
  }
  if (type === ZombieType.WARLOCK) {
    return {
      body: "zombieWarlock_body.png",
      shirt: "zombieWarlock_shirt.png",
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
      handAnchorY: 0.5,
      handAttack: "swing",
      swingRot: WARLOCK_SWING_ROT,
      leg: "zombieWarlock_leg.png",
      legInset: 0,
      legDrop: 0,
      shirtBottomAtFeet: true,
    };
  }
  if (type === ZombieType.PUKER) {
    return {
      body: "zombiePuker_body.png",
      shirt: "zombiePuker_shirt.png",
      head: "zombiePuker_head.png",
      hand: "zombiePuker_hand.png",
      hat: "zombiePuker_bow.png",
      hatTint: PALETTE.zombie.pukerBow,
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
      handAttack: "none",
      leg: "zombiePuker_leg.png",
    };
  }
  if (type === ZombieType.BOOMER) {
    return {
      body: "zombieBoomer_body.png",
      shirt: "zombieBoomer_shirt.png",
      head: "zombieBoomer_head.png",
      hand: "zombieNormal_hand.png",
      hat: "zombieBoomer_hat.png",
      hatTint: PALETTE.zombie.boomerHat,
      shirtTint: PALETTE.zombie.boomerShirt,
      tintParts: true,
      skinTint: PALETTE.zombie.skin,
      scale: zombieVisualScale(type),
      legTint: PALETTE.zombie.skin,
      sourceScaleBody: true,
      extraLegPair: false,
      tintLegs: true,
      tiltBackLeg: true,
      walkStep: WALK_STEP * 1.35,
      explodes: true,
      leg: "zombieBoomer_leg.png",
      bodyLift: 6,
      headOverlap: 4,
      handWalkRot: 0.16,
    };
  }
  if (type === ZombieType.SKELETON) {
    return {
      body: "zombieSkeleton_body.png",
      head: "zombieSkeleton_head.png",
      hand: "zombieSkeleton_hand.png",
      leg: "zombieSkeleton_leg.png",
      tintParts: true,
      skinTint: PALETTE.zombie.skeletonBone,
      scale: zombieVisualScale(type),
      legTint: PALETTE.zombie.skeletonBone,
      sourceScaleBody: false,
      extraLegPair: false,
      tintLegs: true,
      tiltBackLeg: false,
      walkStep: WALK_STEP,
      handAttack: "swing",
      swingRot: SKELETON_SWING_ROT,
      deathSplash: false,
      headTopAtCapsule: true,
      legInset: 0,
      legDrop: 0,
    };
  }
  if (type === ZombieType.DOG || type === ZombieType.BIGDOG) {
    return {
      body: "zombieDog_body.png",
      head: "zombieDog_head.png",
      tintParts: true,
      skinTint: PALETTE.zombie.dogLegs,
      scale: zombieVisualScale(type),
      legTint: PALETTE.zombie.dogLegs,
      sourceScaleBody: false,
      extraLegPair: true,
      tintLegs: true,
      tiltBackLeg: true,
      walkStep: DOG_WALK_STEP,
      headWalkFreq: DOG_HEAD_WALK_FREQ,
      headOnBodyRightFromTop: 0.25,
      fitCapsuleHeight: true,
      legInset: 0,
      legDrop: -4,
      leg: "zombieDog_leg.png",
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

function makeLegPairs(look: ZombieLook, bodyBottom: number, bodyScale: number, hipScale: number): LegPair[] {
  const y = bodyBottom - (look.legInset ?? LEG_INSET) * hipScale + (look.legDrop ?? 0);
  const pairs: LegPair[] = [];
  if (look.extraLegPair) {
    pairs.push(legPair(-12 * hipScale, y, look, bodyScale));
    pairs.push(legPair(10 * hipScale, y, look, bodyScale));
    return pairs;
  }
  pairs.push(legPair(0, y, look, bodyScale));
  return pairs;
}

function legPair(midX: number, y: number, look: ZombieLook, bodyScale: number): LegPair {
  const left = makeLeg(look, look.tiltBackLeg, bodyScale);
  const right = makeLeg(look, false, bodyScale);
  const hip = left.width / 2;
  const leftRest = { x: midX - hip, y };
  const rightRest = { x: midX + hip, y };
  left.position.set(leftRest.x, leftRest.y);
  right.position.set(rightRest.x, rightRest.y);
  return { left, right, leftRest, rightRest, step: Math.min(hip, LEG_STRIDE) };
}

function makeLeg(look: ZombieLook, tilt: boolean, bodyScale: number): Sprite {
  const leg = new Sprite(atlasTexture(look.leg ?? "zombieNormal_leg.png"));
  scaleSprite(leg, bodyScale);
  leg.roundPixels = false;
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
  fitSpriteWidth(sprite, displayWidth);
  return sprite;
}

function fitSpriteWidth(sprite: Sprite, width: number): void {
  const texW = Math.max(1, sprite.texture.width);
  const texH = Math.max(1, sprite.texture.height);
  sprite.width = width;
  sprite.height = width * (texH / texW);
}

function fitSpriteHeight(frame: string, height: number): Sprite {
  const sprite = new Sprite(atlasTexture(frame));
  const texW = Math.max(1, sprite.texture.width);
  const texH = Math.max(1, sprite.texture.height);
  sprite.height = height;
  sprite.width = height * (texW / texH);
  return sprite;
}

function scaleSprite(sprite: Sprite, scale: number): void {
  sprite.width = sprite.texture.width * scale;
  sprite.height = sprite.texture.height * scale;
}

function scaledPart(frame: string, scale: number): Sprite {
  const sprite = new Sprite(atlasTexture(frame));
  scaleSprite(sprite, scale);
  return sprite;
}

function scaledSprite(frame: string): Sprite {
  const sprite = new Sprite(atlasTexture(frame));
  sprite.width = sprite.texture.width * SRC_TO_DISPLAY;
  sprite.height = sprite.texture.height * SRC_TO_DISPLAY;
  return sprite;
}
