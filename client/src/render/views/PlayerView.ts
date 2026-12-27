import {
  DEFAULT_BODY_ARMOR,
  DEFAULT_HELMET_ARMOR,
  DEFAULT_MECH,
  DEFAULT_SHIRT_COLOR,
  DEFAULT_SKIN_COLOR,
  GAME_CONFIG,
  MECH_AIM,
  mechWeaponDisplayHeight,
  armorTint,
  bodyArmorFrame,
  helmetArmorFrame,
  isTunicArmor,
  playerExtent,
  sanitizeMechId,
  shirtTint,
  skinTint,
  type MechId,
} from "@gunsmash/shared";
import { Container, Graphics, Sprite, Text } from "pixi.js";
import { PALETTE, mixRgb } from "../palette";
import { setPlantDepth } from "../depth";
import { atlasTexture, HERO_AVATAR, lookupWeaponVisual, mechTopSpriteTexture, mechWeaponTexture, offsetToPlantBottom, VFX_FILES, vfxTexture } from "../visualRegistry";
import { KNOCK_DIST, KNOCK_MS, spawnKnockDust } from "../knockVfx";
import { viewZoom } from "../camera";

export const PLAYER_RADIUS = playerExtent();

const BAR_WIDTH = 36;
const BAR_HEIGHT = 5;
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
const HELD_BASE_WIDTH = 22;
const SWING_MS = 180;
const WALK_STEP = 0.014;
const MOVE_EPS = 0.4;
const HERO_SCALE = GAME_CONFIG.PLAYER.SPRITE_SCALE;
const MECH_DISPLAY_HEIGHT = 58;
/** Exhaust opening as a fraction of displayed mech height, measured from the sprite center. */
const MECH_EXHAUST: Record<MechId, { y: number; width: number }> = {
  white: { y: 0.3, width: 0.28 },
  slate: { y: 0.25, width: 0.28 },
  red: { y: 0.3, width: 0.4 },
  green: { y: 0.25, width: 0.28 },
};
/** Top-view art faces up the screen. Aim 0 is right, so rotate by aim + 90°. */
const MECH_FACING_OFFSET = MECH_AIM.facingOffset;
/** Right-hand hold in figure space. Mech art faces up, so forward is -Y. */
const MECH_HAND_X = MECH_AIM.handX;
const MECH_HAND_Y = MECH_AIM.handY;
/** Extra forward shift so the weapon midpoint sits past the hand. */
const WEAPON_FORWARD = MECH_AIM.weaponForward;
const SABER_FORWARD = MECH_AIM.saberForward;
const WEAPON_GRIP_ANCHOR = MECH_AIM.gripAnchor;
const SABER_GRIP_ANCHOR = MECH_AIM.saberGripAnchor;
const DEATH_HIDE_MS = 3000;
const EXPLOSION_COUNT = 4;
const EXPLOSION_STAGGER_MS = 55;
const EXPLOSION_MS = 180;
const HEAL_MS = 520;
const HURT_TINT_MIX = 0.38;
const FLOAT_FONT_SIZE = 12;
export const SESSION_TAG_LEN = 6;

const rigs = new Set<PlayerView>();
let matchFightingNow = true;
let suppressKnockUntil = 0;

export function setPlayerMatchFighting(fighting: boolean): void {
  matchFightingNow = fighting;
}

export function suppressPlayerKnock(ms = 700): void {
  suppressKnockUntil = performance.now() + ms;
}

function matchFighting(): boolean {
  return matchFightingNow && performance.now() >= suppressKnockUntil;
}

export type PlayerView = {
  root: Container;
  living: Container;
  figure: Container;
  mech: Sprite;
  thruster: Sprite;
  shieldSphere: Graphics;
  body: Sprite;
  bodyArmor: Sprite;
  head: Sprite;
  helmet: Sprite;
  leftLeg: Sprite;
  rightLeg: Sprite;
  weaponMount: Container;
  weaponSprite: Sprite;
  slash: Graphics;
  hpFill: Graphics;
  shieldFill: Graphics;
  nameTag: Text;
  idTag: Text;
  chatBubble: Container;
  chatBg: Graphics;
  chat: Text;
  chatUntil: number;
  sessionId: string;
  x: number;
  y: number;
  walkPhase: number;
  movingUntil: number;
  thrusting: boolean;
  deadUntil: number;
  isDead: boolean;
  isAway: boolean;
  swingUntil: number;
  swingFrom: number;
  swingTo: number;
  slashFrom: number;
  slashTo: number;
  slashRadius: number;
  restWeapon: number;
  heldHiddenUntil: number;
  charging: boolean;
  chargeAim: number;
  local: boolean;
  mechId: MechId;
  heldVisualId: string;
  skinTint: number;
  shirtTint: number;
  bodyArmorId: string;
  helmetArmorId: string;
  leftLegRest: { x: number; y: number };
  rightLegRest: { x: number; y: number };
  hurtGen: number;
  serverX: number;
  serverY: number;
  serverPoseReady: boolean;
  slideFromX: number;
  slideFromY: number;
  slideToX: number;
  slideToY: number;
  slideStart: number;
  slideMs: number;
  knockFxAt: number;
};

export function createPlayerView(sessionId: string, isLocal = false): PlayerView {
  const root = new Container();
  const living = new Container();
  const figure = new Container();
  figure.scale.set(HERO_SCALE);

  const leftLeg = partSprite(HERO_AVATAR.leg, LEG_WIDTH);
  const rightLeg = partSprite(HERO_AVATAR.leg, LEG_WIDTH);
  leftLeg.anchor.set(0.5, 0);
  rightLeg.anchor.set(0.5, 0);
  leftLeg.tint = PALETTE.player.legs;
  rightLeg.tint = PALETTE.player.legs;

  const body = partSprite(HERO_AVATAR.body, BODY_WIDTH);
  body.anchor.set(0.5);
  body.tint = shirtTint(DEFAULT_SHIRT_COLOR);

  const head = partSprite(HERO_AVATAR.head, HEAD_WIDTH);
  head.anchor.set(0.5);
  head.tint = skinTint(DEFAULT_SKIN_COLOR);

  const bodyArmor = new Sprite();
  bodyArmor.visible = false;
  const helmet = new Sprite();
  helmet.visible = false;

  const bodyTop = -body.height / 2;
  const bodyBottom = body.height / 2;
  head.position.set(0, bodyTop + HEAD_OVERLAP - head.height / 2);
  const leftLegRest = { x: -5, y: bodyBottom - 6 };
  const rightLegRest = { x: 5, y: bodyBottom - 6 };
  leftLeg.position.set(leftLegRest.x, leftLegRest.y);
  rightLeg.position.set(rightLegRest.x, rightLegRest.y);

  const weaponMount = new Container();
  placeMechWeaponMount(weaponMount, "automaticRifle");
  const weapon = new Sprite(mechWeaponTexture("automaticRifle"));
  layoutMechWeapon(weapon, "automaticRifle");
  weaponMount.rotation = 0;
  weaponMount.addChild(weapon);

  figure.addChild(leftLeg, rightLeg, body, bodyArmor, head, helmet, weaponMount);
  const mech = new Sprite(mechTopSpriteTexture());
  mech.anchor.set(0.5);
  const thruster = new Sprite(vfxTexture(VFX_FILES.thruster));
  thruster.anchor.set(0.5, 0);
  thruster.visible = false;
  figure.scale.set(1);
  figure.position.set(0, 0);
  figure.addChild(mech);
  figure.addChild(thruster);
  figure.addChild(weaponMount);
  hideLegacyRig({ leftLeg, rightLeg, body, bodyArmor, head, helmet, weaponMount });
  const shieldSphere = new Graphics();
  shieldSphere.eventMode = "none";
  living.addChild(figure);
  living.addChild(shieldSphere);
  layoutMechSprite(mech);
  layoutThruster(thruster, mech, DEFAULT_MECH);

  const slash = new Graphics();
  living.addChild(slash);

  const barY = -MECH_DISPLAY_HEIGHT / 2 - 10;
  const shieldY = barY - 6;
  const hpBg = new Graphics();
  hpBg.rect(-BAR_WIDTH / 2, barY, BAR_WIDTH, BAR_HEIGHT).fill(PALETTE.status.hpTrack);
  living.addChild(hpBg);

  const hpFill = new Graphics();
  living.addChild(hpFill);
  setPlayerHealthBar(hpFill, GAME_CONFIG.PLAYER.MAX_HP, GAME_CONFIG.PLAYER.MAX_HP, barY);
  const shieldFill = new Graphics();
  living.addChild(shieldFill);
  setPlayerShieldBar(shieldFill, 0, shieldY);
  const zoom = viewZoom();
  const nameTag = new Text({
    text: GAME_CONFIG.PLAYER.DEFAULT_NAME,
    resolution: Math.max(1, window.devicePixelRatio || 1),
    roundPixels: true,
    style: {
      fontFamily: "Arial",
      fontSize: 8 * zoom,
      fontWeight: "700",
      fill: PALETTE.ui.text,
      stroke: { color: PALETTE.ui.bg, width: 3 },
      align: "center",
      padding: 4,
    },
  });
  nameTag.anchor.set(0.5, 1);
  nameTag.scale.set(1 / zoom);
  nameTag.position.set(0, shieldY - 1);
  living.addChild(nameTag);
  const idTag = new Text({
    text: sessionTag(sessionId),
    resolution: Math.max(1, window.devicePixelRatio || 1),
    roundPixels: true,
    style: {
      fontFamily: "Arial",
      fontSize: 7 * zoom,
      fontWeight: "700",
      fill: PALETTE.accent.gold,
      stroke: { color: PALETTE.ui.bg, width: 3 },
      align: "center",
      padding: 4,
    },
  });
  idTag.anchor.set(0.5, 1);
  idTag.scale.set(1 / zoom);
  idTag.position.set(0, shieldY - 11);
  idTag.visible = adminToolsOpen();
  living.addChild(idTag);
  const chatBubble = new Container();
  chatBubble.visible = false;
  const chatBg = new Graphics();
  const chat = new Text({
    text: "",
    resolution: Math.max(2, (window.devicePixelRatio || 1) * 2),
    roundPixels: true,
    style: {
      fontFamily: "Segoe UI Emoji, Apple Color Emoji, Noto Color Emoji, Twemoji Mozilla, sans-serif",
      fontSize: 10 * zoom,
    },
  });
  chat.anchor.set(0.5);
  chat.scale.set(1 / zoom);
  chatBubble.addChild(chatBg, chat);
  living.addChild(chatBubble);
  root.addChild(living);

  const view: PlayerView = {
    root,
    living,
    figure,
    mech,
    thruster,
    shieldSphere,
    body,
    bodyArmor,
    head,
    helmet,
    leftLeg,
    rightLeg,
    weaponMount,
    weaponSprite: weapon,
    slash,
    hpFill,
    shieldFill,
    nameTag,
    idTag,
    chatBubble,
    chatBg,
    chat,
    chatUntil: 0,
    sessionId,
    x: 0,
    y: 0,
    walkPhase: 0,
    movingUntil: 0,
    thrusting: false,
    deadUntil: 0,
    isDead: false,
    isAway: false,
    swingUntil: 0,
    swingFrom: 0,
    swingTo: 0,
    slashFrom: 0,
    slashTo: 0,
    slashRadius: 0,
    restWeapon: 0,
    heldHiddenUntil: 0,
    charging: false,
    chargeAim: 0,
    local: isLocal,
    mechId: DEFAULT_MECH,
    heldVisualId: "automaticRifle00",
    skinTint: skinTint(DEFAULT_SKIN_COLOR),
    shirtTint: shirtTint(DEFAULT_SHIRT_COLOR),
    bodyArmorId: DEFAULT_BODY_ARMOR,
    helmetArmorId: DEFAULT_HELMET_ARMOR,
    leftLegRest,
    rightLegRest,
    hurtGen: 0,
    serverX: 0,
    serverY: 0,
    serverPoseReady: false,
    slideFromX: 0,
    slideFromY: 0,
    slideToX: 0,
    slideToY: 0,
    slideStart: 0,
    slideMs: 0,
    knockFxAt: 0,
  };
  (hpFill as Graphics & { barY?: number }).barY = barY;
  (shieldFill as Graphics & { barY?: number }).barY = shieldY;
  rigs.add(view);
  return view;
}

export function setLocalHeldVisual(visualId: string): void {
  for (const view of rigs) {
    if (!view.local) {
      continue;
    }
    applyHeldVisual(view, visualId);
  }
}

export function setPlayerHeldVisual(view: PlayerView, visualId: string): void {
  applyHeldVisual(view, visualId);
}

function applyHeldVisual(view: PlayerView, visualId: string): void {
  if (view.heldVisualId === visualId) {
    return;
  }
  view.heldVisualId = visualId;
  const sprite = view.weaponSprite;
  sprite.texture = mechWeaponTexture(visualId);
  layoutMechWeapon(sprite, visualId);
  placeMechWeaponMount(view.weaponMount, visualId);
  sprite.rotation = 0;
  view.restWeapon = 0;
  if (view.swingUntil <= 0) {
    view.weaponMount.rotation = 0;
  }
}

function placeMechWeaponMount(mount: Container, visualId: string): void {
  const forward = isSaberVisual(visualId) ? SABER_FORWARD : WEAPON_FORWARD;
  mount.position.set(MECH_HAND_X, MECH_HAND_Y - forward);
}

function layoutMechWeapon(sprite: Sprite, visualId: string): void {
  const texW = Math.max(1, sprite.texture.width);
  const texH = Math.max(1, sprite.texture.height);
  const height = mechWeaponDisplayHeight(visualId);
  sprite.height = height;
  sprite.width = height * (texW / texH);
  sprite.anchor.set(0.5, visualId.includes("beamSaber") ? SABER_GRIP_ANCHOR : WEAPON_GRIP_ANCHOR);
  sprite.position.set(0, 0);
  sprite.rotation = 0;
}

function isSaberVisual(visualId: string): boolean {
  return visualId.includes("beamSaber");
}

function heldPose(visualId: string): { heldScale: number; idleAngleOffsetDeg: number } {
  for (const def of Object.values(GAME_CONFIG.WEAPONS)) {
    if (def.visualId === visualId) {
      return { heldScale: def.heldScale, idleAngleOffsetDeg: def.idleAngleOffsetDeg };
    }
  }
  const potion = GAME_CONFIG.ITEMS.potion;
  if (potion.visualId === visualId) {
    return { heldScale: potion.heldScale, idleAngleOffsetDeg: potion.idleAngleOffsetDeg };
  }
  return { heldScale: 1, idleAngleOffsetDeg: 0 };
}

export function destroyPlayerView(view: PlayerView): void {
  rigs.delete(view);
  view.root.destroy();
}

export function playPlayerDeath(view: PlayerView, fx: Container, x: number, y: number): void {
  const now = performance.now();
  view.deadUntil = now + DEATH_HIDE_MS;
  view.living.visible = false;
  view.thruster.visible = false;
  for (let i = 0; i < EXPLOSION_COUNT; i += 1) {
    window.setTimeout(() => {
      spawnDeathExplosion(fx, x, y, i);
    }, i * EXPLOSION_STAGGER_MS);
  }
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

export function sessionTag(sessionId: string): string {
  return sessionId.slice(0, SESSION_TAG_LEN);
}

function adminToolsOpen(): boolean {
  return document.body.classList.contains("admin-tools-open");
}

export function setAdminSessionTagsVisible(visible: boolean): void {
  for (const view of rigs) {
    if (view.idTag.destroyed) {
      continue;
    }
    view.idTag.visible = visible;
  }
}

export function setPlayerNameTag(view: PlayerView, name: string | undefined): void {
  const next = name && name.trim().length > 0 ? name.trim() : GAME_CONFIG.PLAYER.DEFAULT_NAME;
  if (view.nameTag.text === next) {
    return;
  }
  view.nameTag.text = next;
}

export function applyPlayerLooks(
  view: PlayerView,
  skinId: string | undefined,
  shirtId: string | undefined,
  bodyArmorId: string | undefined = DEFAULT_BODY_ARMOR,
  helmetArmorId: string | undefined = DEFAULT_HELMET_ARMOR,
): void {
  view.skinTint = skinTint(skinId);
  view.shirtTint = shirtTint(shirtId);
  view.bodyArmorId = bodyArmorId;
  view.helmetArmorId = helmetArmorId;
  if (view.head.destroyed || view.body.destroyed) {
    return;
  }
  view.head.tint = view.skinTint;
  view.body.tint = view.shirtTint;
  layoutBodyArmor(view.bodyArmor, view.body, view.head, bodyArmorId);
  layoutHelmet(view.helmet, view.head, helmetArmorId);
  view.bodyArmor.tint = armorTint(bodyArmorId);
  view.helmet.tint = armorTint(helmetArmorId);
  hideLegacyRig(view);
}

export function applyPlayerMech(view: PlayerView, mechId: string | undefined): void {
  if (view.mech.destroyed) {
    return;
  }
  view.mechId = sanitizeMechId(mechId);
  view.mech.texture = mechTopSpriteTexture(view.mechId);
  layoutMechSprite(view.mech);
  layoutThruster(view.thruster, view.mech, view.mechId);
}

function layoutThruster(thruster: Sprite, mech: Sprite, mechId: MechId): void {
  if (thruster.destroyed) {
    return;
  }
  thruster.texture = vfxTexture(VFX_FILES.thruster);
  const texW = Math.max(1, thruster.texture.width);
  const texH = Math.max(1, thruster.texture.height);
  const exhaust = MECH_EXHAUST[mechId];
  const width = Math.max(12, mech.width * exhaust.width);
  thruster.width = width;
  thruster.height = width * (texH / texW);
  thruster.anchor.set(0.5, 0);
  thruster.position.set(0, mech.height * exhaust.y);
}

function layoutMechSprite(mech: Sprite): void {
  const mechTexW = Math.max(1, mech.texture.width);
  const mechTexH = Math.max(1, mech.texture.height);
  const longSide = Math.max(mechTexW, mechTexH);
  mech.width = MECH_DISPLAY_HEIGHT * (mechTexW / longSide);
  mech.height = MECH_DISPLAY_HEIGHT * (mechTexH / longSide);
}

export function playPlayerHeal(view: PlayerView, _amount: number = GAME_CONFIG.ITEMS.potion.heal): void {
  flashPlayerTint(view, PALETTE.fx.heal);
  spawnHealMarks(view);
}

export function playPlayerHurt(view: PlayerView, amount: number): void {
  flashPlayerTint(view, PALETTE.status.hpBad);
  if (amount > 0) {
    spawnPlayerFloat(view, `-${Math.round(amount)}`, PALETTE.status.hpBad);
  }
}

function flashPlayerTint(view: PlayerView, color: number): void {
  view.hurtGen += 1;
  const gen = view.hurtGen;
  view.mech.tint = mixRgb(0xffffff, color, HURT_TINT_MIX);
  window.setTimeout(() => {
    if (view.mech.destroyed || view.hurtGen !== gen) {
      return;
    }
    view.mech.tint = 0xffffff;
  }, 160);
}

function spawnHealMarks(view: PlayerView): void {
  const offsets = [-12, 0, 12];
  for (let i = 0; i < offsets.length; i += 1) {
    const dx = offsets[i] ?? 0;
    window.setTimeout(() => {
      if (view.living.destroyed) {
        return;
      }
      spawnPlayerFloat(view, "+", PALETTE.fx.heal, dx);
    }, i * 70);
  }
}

function spawnPlayerFloat(view: PlayerView, text: string, color: number, dx = 0): void {
  const zoom = viewZoom();
  const label = new Text({
    text,
    resolution: Math.max(1, window.devicePixelRatio || 1),
    roundPixels: true,
    style: {
      fontFamily: "Arial",
      fontSize: FLOAT_FONT_SIZE * zoom,
      fontWeight: "700",
      fill: color,
      stroke: { color: PALETTE.ui.bg, width: 3 },
    },
  });
  label.anchor.set(0.5);
  label.scale.set(1 / zoom);
  const x = dx;
  const y = -MECH_DISPLAY_HEIGHT / 2 - 28;
  label.position.set(x, y);
  view.living.addChild(label);
  const started = performance.now();
  const tick = (): void => {
    if (label.destroyed) {
      return;
    }
    const t = Math.min(1, (performance.now() - started) / HEAL_MS);
    label.alpha = 1 - t;
    label.position.set(x, y - t * 28);
    if (t < 1) {
      window.requestAnimationFrame(tick);
      return;
    }
    label.destroy();
  };
  tick();
}

export function showPlayerEmoji(sessionId: string, emoji: string): void {
  const view = findPlayerView(sessionId);
  if (!view) {
    return;
  }
  view.chat.text = emoji;
  view.chatBubble.visible = true;
  view.chatUntil = performance.now() + 2800;
  layoutSpeechBubble(view);
}

function layoutSpeechBubble(view: PlayerView): void {
  const padX = 4;
  const padY = 2;
  const w = Math.max(16, view.chat.width + padX * 2);
  const h = Math.max(14, view.chat.height + padY * 2);
  view.chat.position.set(w / 2, h / 2);
  view.chatBg.clear();
  view.chatBg.roundRect(0, 0, w, h, 5).fill({ color: PALETTE.ui.bg, alpha: 0.55 }).stroke({
    width: 1,
    color: PALETTE.ui.border,
    alpha: 0.45,
  });
  view.chatBg.moveTo(6, h).lineTo(8, h + 2).lineTo(10, h).fill({ color: PALETTE.ui.bg, alpha: 0.55 });
  const barY = (view.hpFill as Graphics & { barY?: number }).barY ?? -28;
  view.chatBubble.position.set(PLAYER_RADIUS * 0.35, barY - h + 10);
}

export function findPlayerView(sessionId: string): PlayerView | undefined {
  for (const view of rigs) {
    if (view.sessionId === sessionId) {
      return view;
    }
  }
  return undefined;
}

export function syncPlayerRig(
  view: PlayerView,
  x: number,
  y: number,
  aim: number,
  smooth = false,
  fx?: Container,
): void {
  facePlayer(view, aim);
  if (view.local || !smooth) {
    snapPlayerPose(view, x, y);
    return;
  }
  const fromX = view.root.x;
  const fromY = view.root.y;
  const placed = view.x !== 0 || view.y !== 0;
  const dx = x - fromX;
  const dy = y - fromY;
  const dist = Math.hypot(dx, dy);
  if (!placed || dist <= MOVE_EPS || dist > 400 || (!matchFighting() && dist > KNOCK_DIST)) {
    snapPlayerPose(view, x, y);
    return;
  }
  const now = performance.now();
  const knock = dist > KNOCK_DIST;
  view.slideFromX = fromX;
  view.slideFromY = fromY;
  view.slideToX = x;
  view.slideToY = y;
  view.slideStart = now;
  view.slideMs = knock ? KNOCK_MS : 55;
  view.movingUntil = now + Math.max(view.slideMs, 120);
  if (knock && fx) {
    spawnKnockDust(fx, fromX, fromY, dx / dist, dy / dist);
  }
}

export function playPlayerKnockDust(view: PlayerView, toX: number, toY: number, fx: Container): void {
  const dx = toX - view.x;
  const dy = toY - view.y;
  const dist = Math.hypot(dx, dy);
  const now = performance.now();
  if (dist <= KNOCK_DIST || now - view.knockFxAt < 280) {
    return;
  }
  view.knockFxAt = now;
  spawnKnockDust(fx, view.x, view.y, dx / dist, dy / dist);
}

export function setPlayerServerPose(view: PlayerView, x: number, y: number, fx?: Container): void {
  const dx = x - view.serverX;
  const dy = y - view.serverY;
  const jump = Math.hypot(dx, dy);
  if (view.serverPoseReady && fx && jump > KNOCK_DIST && jump < 180 && matchFighting()) {
    const now = performance.now();
    if (now - view.knockFxAt > 280) {
      view.knockFxAt = now;
      const fromX = view.x;
      const fromY = view.y;
      const ox = x - fromX;
      const oy = y - fromY;
      const len = Math.hypot(ox, oy) || jump;
      spawnKnockDust(fx, fromX, fromY, ox / len, oy / len);
    }
  }
  view.serverX = x;
  view.serverY = y;
  view.serverPoseReady = true;
}

function snapPlayerPose(view: PlayerView, x: number, y: number): void {
  view.slideMs = 0;
  const dist = Math.hypot(x - view.x, y - view.y);
  if (matchFighting() && dist > MOVE_EPS && dist < KNOCK_DIST) {
    view.movingUntil = performance.now() + 120;
  }
  view.x = x;
  view.y = y;
  view.root.position.set(x, y);
  setPlantDepth(view.root, y + PLAYER_RADIUS);
}

function advancePlayerSlide(view: PlayerView, now: number): void {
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
  setPlantDepth(view.root, y + PLAYER_RADIUS);
  if (t >= 1) {
    view.slideMs = 0;
    view.x = view.slideToX;
    view.y = view.slideToY;
  }
}

function facePlayer(view: PlayerView, aim: number): void {
  view.figure.scale.set(1);
  view.figure.rotation = aim + MECH_FACING_OFFSET;
}

export function closestPlayerView(x: number, y: number, maxDist = 24): PlayerView | undefined {
  let closest: PlayerView | undefined;
  let closestDist = maxDist;
  for (const view of rigs) {
    const dist = Math.hypot(view.x - x, view.y - y);
    if (dist < closestDist) {
      closestDist = dist;
      closest = view;
    }
  }
  return closest;
}

function figureLocalToWorld(view: PlayerView, localX: number, localY: number): { x: number; y: number } {
  const cos = Math.cos(view.figure.rotation);
  const sin = Math.sin(view.figure.rotation);
  return {
    x: view.root.x + view.figure.x + (localX * cos - localY * sin) * view.figure.scale.x,
    y: view.root.y + view.figure.y + (localX * sin + localY * cos) * view.figure.scale.y,
  };
}

function weaponLocalToFigure(view: PlayerView, localX: number, localY: number): { x: number; y: number } {
  const sprite = view.weaponSprite;
  const mount = view.weaponMount;
  const sc = Math.cos(sprite.rotation);
  const ss = Math.sin(sprite.rotation);
  const sx = localX * sc - localY * ss + sprite.x;
  const sy = localX * ss + localY * sc + sprite.y;
  const mc = Math.cos(mount.rotation);
  const ms = Math.sin(mount.rotation);
  return {
    x: sx * mc - sy * ms + mount.x,
    y: sx * ms + sy * mc + mount.y,
  };
}

/** World position of the held sprite's center (anchor). */
export function heldSpriteCenterWorld(view: PlayerView): { x: number; y: number } {
  const local = weaponLocalToFigure(view, 0, 0);
  return figureLocalToWorld(view, local.x, local.y);
}

/** World position of the weapon muzzle or blade tip. Mech weapons point up the sprite. */
export function heldWeaponTipWorld(view: PlayerView): { x: number; y: number } {
  const sprite = view.weaponSprite;
  const local = weaponLocalToFigure(view, 0, -sprite.anchor.y * sprite.height);
  return figureLocalToWorld(view, local.x, local.y);
}

/** World position of the held sprite's local right edge (art-space +x). */
export function heldSpriteRightWorld(view: PlayerView): { x: number; y: number } {
  const sprite = view.weaponSprite;
  const localX = Math.max(1, sprite.texture.width) * (1 - sprite.anchor.x);
  const scaledX = localX * sprite.scale.x;
  const scaledY = 0;
  const cos = Math.cos(sprite.rotation);
  const sin = Math.sin(sprite.rotation);
  const sx = scaledX * cos - scaledY * sin + sprite.x;
  const sy = scaledX * sin + scaledY * cos + sprite.y;
  const mount = view.weaponMount;
  const mc = Math.cos(mount.rotation);
  const ms = Math.sin(mount.rotation);
  const mx = sx * mc - sy * ms + mount.x;
  const my = sx * ms + sy * mc + mount.y;
  return {
    x: view.root.x + view.figure.x + mx * view.figure.scale.x,
    y: view.root.y + view.figure.y + my * view.figure.scale.y,
  };
}

export function hideHeldWeaponFor(view: PlayerView, durationMs: number): void {
  view.heldHiddenUntil = performance.now() + durationMs;
  view.weaponSprite.visible = false;
}

export function aimHeldWeaponAt(view: PlayerView, aim: number): void {
  facePlayer(view, aim);
}

export function playPlayerSwingAt(
  x: number,
  y: number,
  aim: number,
  coneRad: number,
  slashRadius = 0,
  sessionId?: string,
): void {
  const view = (sessionId ? findPlayerView(sessionId) : undefined) ?? closestPlayerView(x, y);
  if (!view) {
    return;
  }
  startConeSwing(view, aim, coneRad, slashRadius);
}

function syncPlayerLivingVisible(view: PlayerView, now: number): void {
  view.living.visible = !view.isAway && !view.isDead && now >= view.deadUntil;
}

export function setPlayerDead(view: PlayerView, isDead: boolean): void {
  view.isDead = isDead;
  syncPlayerLivingVisible(view, performance.now());
}

export function setPlayerAway(view: PlayerView, away: boolean): void {
  view.isAway = away;
  syncPlayerLivingVisible(view, performance.now());
}

export function tickPlayerRigs(now: number, deltaMS: number): void {
  for (const view of rigs) {
    if (!view.local) {
      advancePlayerSlide(view, now);
    }
    syncPlayerLivingVisible(view, now);
    if (view.isAway || view.isDead || now < view.deadUntil) {
      view.slash.clear();
      view.thruster.visible = false;
      continue;
    }
    const moving = now < view.movingUntil;
    const thrusting = view.local ? view.thrusting : moving;
    view.thruster.visible = thrusting;
    layoutThruster(view.thruster, view.mech, view.mechId);
    if (thrusting) {
      const flicker = 0.92 + Math.sin(now / 40) * 0.08;
      view.thruster.scale.y = Math.abs(view.thruster.scale.x) * flicker;
    }
    if (moving) {
      view.walkPhase += deltaMS * WALK_STEP;
      const mid = (view.leftLegRest.x + view.rightLegRest.x) / 2;
      const span = (view.rightLegRest.x - view.leftLegRest.x) / 2;
      const stride = Math.sin(view.walkPhase) * span;
      view.leftLeg.position.set(mid + stride, view.leftLegRest.y);
      view.rightLeg.position.set(mid - stride, view.rightLegRest.y);
    } else {
      view.leftLeg.position.set(view.leftLegRest.x, view.leftLegRest.y);
      view.rightLeg.position.set(view.rightLegRest.x, view.rightLegRest.y);
    }

    view.slash.clear();
    if (view.swingUntil <= 0) {
      view.weaponMount.rotation = 0;
    } else {
      const t = Math.min(1, 1 - (view.swingUntil - now) / SWING_MS);
      const u = Math.max(0, t);
      if (isSaberVisual(view.heldVisualId)) {
        view.weaponMount.rotation = view.swingFrom + (view.swingTo - view.swingFrom) * u;
      } else {
        view.weaponMount.rotation = 0;
      }
      if (t >= 1) {
        view.swingUntil = 0;
        view.weaponMount.rotation = 0;
      }
    }
    view.weaponSprite.visible = true;
    view.weaponMount.visible = true;
    hideLegacyRig(view);
    if (view.chatUntil > 0 && now >= view.chatUntil) {
      view.chatUntil = 0;
      view.chatBubble.visible = false;
    }
  }
}

function startConeSwing(view: PlayerView, aim: number, coneRad: number, slashRadius: number): void {
  view.slashFrom = aim - coneRad;
  view.slashTo = aim + coneRad;
  view.slashRadius = slashRadius;
  view.swingUntil = performance.now() + SWING_MS;
  if (isSaberVisual(view.heldVisualId)) {
    view.swingFrom = -coneRad;
    view.swingTo = coneRad;
    view.weaponMount.rotation = view.swingFrom;
    return;
  }
  view.swingFrom = 0;
  view.swingTo = 0;
  view.weaponMount.rotation = 0;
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
    .fill(ratio > 0.35 ? PALETTE.status.hpGood : PALETTE.status.hpBad);
}

export function setPlayerShieldBar(
  shieldFill: Graphics,
  shield: number,
  barY?: number,
): void {
  const y = barY ?? (shieldFill as Graphics & { barY?: number }).barY ?? -PLAYER_RADIUS - 18;
  shieldFill.clear();
  const amount = Math.max(0, shield);
  if (amount <= 0) {
    return;
  }
  const ratio = Math.min(1, amount / Math.max(1, GAME_CONFIG.CONSUMABLES.SHIELD_AMOUNT));
  shieldFill.rect(-BAR_WIDTH / 2, y, BAR_WIDTH, 4).fill(PALETTE.status.hpTrack);
  shieldFill.rect(-BAR_WIDTH / 2, y, BAR_WIDTH * ratio, 4).fill(PALETTE.status.shield);
}

export function setPlayerShieldSphere(sphere: Graphics, shield: number): void {
  sphere.clear();
  if (shield <= 0) {
    return;
  }
  const radius = MECH_DISPLAY_HEIGHT * 0.62;
  sphere.circle(0, 0, radius).fill({ color: PALETTE.status.shield, alpha: 0.28 });
  sphere.circle(0, 0, radius).stroke({ width: 2.6, color: 0x7dd3fc, alpha: 0.95 });
}

function layoutBodyArmor(armor: Sprite, body: Sprite, head: Sprite, id: string | undefined): void {
  const frame = bodyArmorFrame(id);
  if (!frame) {
    armor.visible = false;
    return;
  }
  armor.visible = true;
  armor.texture = atlasTexture(frame);
  armor.anchor.set(0.5, 0);
  const texW = Math.max(1, armor.texture.width);
  const texH = Math.max(1, armor.texture.height);
  const width = isTunicArmor(id) ? head.width : body.width;
  armor.width = width;
  armor.height = width * (texH / texW);
  armor.position.set(isTunicArmor(id) ? head.x : body.x, body.y - body.height / 2);
}

function layoutHelmet(helmet: Sprite, head: Sprite, id: string | undefined): void {
  const frame = helmetArmorFrame(id);
  if (!frame) {
    helmet.visible = false;
    return;
  }
  helmet.visible = true;
  helmet.texture = atlasTexture(frame);
  const texW = Math.max(1, helmet.texture.width);
  const texH = Math.max(1, helmet.texture.height);
  if (isTunicArmor(id)) {
    helmet.anchor.set(0.5, 0);
    helmet.width = head.width;
    helmet.height = head.width * (texH / texW);
    helmet.position.set(head.x, head.y - head.height / 2);
    return;
  }
  helmet.anchor.set(0.5, 1);
  helmet.width = head.width;
  helmet.height = head.width * (texH / texW);
  helmet.position.set(head.x, head.y + head.height / 2);
}

function hideLegacyRig(view: {
  leftLeg: Sprite;
  rightLeg: Sprite;
  body: Sprite;
  bodyArmor: Sprite;
  head: Sprite;
  helmet: Sprite;
  weaponMount: Container;
}): void {
  view.leftLeg.visible = false;
  view.rightLeg.visible = false;
  view.body.visible = false;
  view.bodyArmor.visible = false;
  view.head.visible = false;
  view.helmet.visible = false;
}

function partSprite(frame: string, displayWidth: number): Sprite {
  const sprite = new Sprite(atlasTexture(frame));
  const texW = Math.max(1, sprite.texture.width);
  const texH = Math.max(1, sprite.texture.height);
  sprite.width = displayWidth;
  sprite.height = displayWidth * (texH / texW);
  return sprite;
}

