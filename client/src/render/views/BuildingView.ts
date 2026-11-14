import { Container, Graphics, Sprite } from "pixi.js";
import { BuildingType, GAME_CONFIG, buildingCellsWide, buildingLevelStats, buildingVisualId, isCombatTower } from "@nomadfort/shared";
import { PALETTE } from "../palette";
import { makeGroundShadow, paintGroundShadow, SHADOW_WIDTH_SCALE } from "../groundShadow";
import {
  CASTLE_RIBBON_MAX,
  layoutBuildingSprite,
  layoutCastleStack,
  layoutTowerOverlay,
  layoutTowerRibbon,
  layoutTowerStack,
  layoutWallStack,
  lookupBuildingVisual,
  towerOverlayKit,
  WALL_ARMOR_SLOTS,
  WALL_MID_MAX,
} from "../visualRegistry";

const BAR_WIDTH = 36;
const BAR_HEIGHT = 5;
const SHOOTER_RESET_MS = 1000;
const FACE_EPS = 0.08;

type TowerShooter = {
  sprite?: Sprite;
  origin?: Sprite;
  resetAt: number;
};

const towerShooters = new Map<string, TowerShooter>();

export type BuildingView = {
  root: Container;
  shadow: Graphics;
  body: Sprite;
  ribbon?: Sprite;
  shooter?: Sprite;
  weaponBase?: Sprite;
  wallMids?: Sprite[];
  wallTop?: Sprite;
  wallArmors?: Sprite[];
  castleTowers?: Sprite;
  castleTowersTops?: Sprite;
  castleRibbons?: Sprite[];
  towerPedestal?: Sprite;
  towerArmor?: Sprite;
  hpBg: Graphics;
  hpFill: Graphics;
  upgradeDot?: Graphics;
  barY: number;
  lastHp: number;
  lastLevel: number;
};

export function createBuildingView(
  type: string,
  hp: number,
  level = 1,
): BuildingView {
  const root = new Container();

  const body = new Sprite();
  let wallMids: Sprite[] | undefined;
  let wallTop: Sprite | undefined;
  let wallArmors: Sprite[] | undefined;
  let castleTowers: Sprite | undefined;
  let castleTowersTops: Sprite | undefined;
  let castleRibbons: Sprite[] | undefined;
  let castleTopY: number | undefined;
  let towerPedestal: Sprite | undefined;
  let towerArmor: Sprite | undefined;
  if (type === BuildingType.WALL) {
    wallMids = Array.from({ length: WALL_MID_MAX }, () => new Sprite());
    wallTop = new Sprite();
    wallArmors = Array.from({ length: WALL_ARMOR_SLOTS }, () => new Sprite());
    layoutWallStack({ base: body, mids: wallMids, top: wallTop, armors: wallArmors }, level);
    root.addChild(body);
    const armor0 = wallArmors[0];
    if (armor0) {
      root.addChild(armor0);
    }
    for (let i = 0; i < wallMids.length; i++) {
      const mid = wallMids[i];
      const armor = wallArmors[i + 1];
      if (mid) {
        root.addChild(mid);
      }
      if (armor) {
        root.addChild(armor);
      }
    }
    root.addChild(wallTop);
  } else if (type === BuildingType.CASTLE) {
    castleTowers = new Sprite();
    castleTowersTops = new Sprite();
    castleRibbons = Array.from({ length: CASTLE_RIBBON_MAX }, () => new Sprite());
    castleTopY = layoutCastleStack(
      { body, towers: castleTowers, towersTops: castleTowersTops, ribbons: castleRibbons },
      level,
    );
    root.addChild(body);
    root.addChild(castleTowers);
    root.addChild(castleTowersTops);
    for (const flag of castleRibbons) {
      root.addChild(flag);
    }
  } else if (isCombatTower(type)) {
    towerPedestal = new Sprite();
    towerArmor = new Sprite();
    layoutTowerStack({ body, pedestal: towerPedestal, armor: towerArmor }, type, level);
    root.addChild(towerPedestal);
    root.addChild(body);
    root.addChild(towerArmor);
  } else {
    applyBuildingSprite(body, type, level);
    root.addChild(body);
  }

  let ribbon: Sprite | undefined;
  if (isCombatTower(type)) {
    ribbon = new Sprite();
    layoutTowerRibbon(ribbon, body, level);
    root.addChild(ribbon);
  }

  const kit = towerOverlayKit(type);
  let weaponBase: Sprite | undefined;
  let shooter: Sprite | undefined;
  if (kit?.shooter) {
    shooter = new Sprite();
    layoutTowerOverlay(shooter, kit.shooter, body);
    root.addChild(shooter);
  }
  if (kit?.base) {
    weaponBase = new Sprite();
    layoutTowerOverlay(weaponBase, kit.base, body);
    root.addChild(weaponBase);
  }

  const barY = healthBarY(body, wallTop, castleTopY);
  const hpBg = new Graphics();
  root.addChild(hpBg);

  const hpFill = new Graphics();
  root.addChild(hpFill);

  root.sortableChildren = true;
  const shadow = makeGroundShadow(1, 0);
  root.addChild(shadow);

  let upgradeDot: Graphics | undefined;
  if (type === BuildingType.CASTLE) {
    upgradeDot = new Graphics();
    upgradeDot.visible = false;
    upgradeDot.zIndex = 0;
    root.addChildAt(upgradeDot, 0);
    layoutUpgradeHalo(upgradeDot);
  }

  const view: BuildingView = {
    root,
    shadow,
    body,
    hpBg,
    hpFill,
    barY,
    lastHp: hp,
    lastLevel: level,
    ...(ribbon ? { ribbon } : {}),
    ...(shooter ? { shooter } : {}),
    ...(weaponBase ? { weaponBase } : {}),
    ...(wallMids ? { wallMids } : {}),
    ...(wallTop ? { wallTop } : {}),
    ...(wallArmors ? { wallArmors } : {}),
    ...(castleTowers ? { castleTowers } : {}),
    ...(castleTowersTops ? { castleTowersTops } : {}),
    ...(castleRibbons ? { castleRibbons } : {}),
    ...(towerPedestal ? { towerPedestal } : {}),
    ...(towerArmor ? { towerArmor } : {}),
    ...(upgradeDot ? { upgradeDot } : {}),
  };
  paintBuildingHealth(view, type, hp, level, barY);
  layoutBuildingShadow(view, type);
  return view;
}

export function registerTowerShooter(
  id: string,
  shooter: Sprite | undefined,
  origin?: Sprite,
): void {
  if (!shooter && !origin) {
    towerShooters.delete(id);
    return;
  }
  towerShooters.set(id, {
    ...(shooter ? { sprite: shooter } : {}),
    ...(origin ? { origin } : {}),
    resetAt: 0,
  });
}

export function unregisterTowerShooter(id: string): void {
  towerShooters.delete(id);
}

export function aimTowerShooter(id: string, startX: number, startY: number, endX: number, endY: number): void {
  const entry = towerShooters.get(id);
  const sprite = entry?.sprite;
  if (!entry || !sprite || sprite.destroyed) {
    return;
  }
  const origin = spriteWorld(sprite);
  const aim = Math.atan2(endY - origin.y, endX - origin.x);
  poseTowerShooter(sprite, aim);
  entry.resetAt = performance.now() + SHOOTER_RESET_MS;
}

/** Archer/cannon: right-middle of the weapon. Mage: top of the crystal. */
export function towerShooterMuzzleWorld(id: string): { x: number; y: number } | undefined {
  const entry = towerShooters.get(id);
  if (!entry) {
    return undefined;
  }
  const shooter = entry.sprite;
  if (shooter && !shooter.destroyed) {
    const localX = shooter.texture.width * (1 - shooter.anchor.x);
    const localY = shooter.texture.height * (0.5 - shooter.anchor.y);
    return localToWorld(shooter, localX, localY);
  }
  const cap = entry.origin;
  if (cap && !cap.destroyed) {
    const localX = cap.texture.width * (0.5 - cap.anchor.x);
    const localY = cap.texture.height * (0 - cap.anchor.y);
    return localToWorld(cap, localX, localY);
  }
  return undefined;
}

export function tickTowerShooters(now: number): void {
  for (const [id, entry] of towerShooters) {
    const sprite = entry.sprite;
    if ((!sprite || sprite.destroyed) && (!entry.origin || entry.origin.destroyed)) {
      towerShooters.delete(id);
      continue;
    }
    if (sprite && !sprite.destroyed && entry.resetAt > 0 && now >= entry.resetAt) {
      restTowerShooter(sprite);
      entry.resetAt = 0;
    }
  }
}

export function setBuildingAppearance(
  view: BuildingView,
  type: string,
  level: number,
): void {
  let castleTopY: number | undefined;
  if (type === BuildingType.WALL && view.wallMids && view.wallTop && view.wallArmors) {
    layoutWallStack(
      { base: view.body, mids: view.wallMids, top: view.wallTop, armors: view.wallArmors },
      level,
    );
  } else if (type === BuildingType.CASTLE && view.castleTowersTops && view.castleRibbons) {
    castleTopY = layoutCastleStack(
      {
        body: view.body,
        towers: view.castleTowers,
        towersTops: view.castleTowersTops,
        ribbons: view.castleRibbons,
      },
      level,
    );
  } else if (isCombatTower(type)) {
    layoutTowerStack(
      { body: view.body, pedestal: view.towerPedestal, armor: view.towerArmor },
      type,
      level,
    );
  } else {
    applyBuildingSprite(view.body, type, level);
  }
  const kit = towerOverlayKit(type);
  if (view.weaponBase && kit?.base) {
    layoutTowerOverlay(view.weaponBase, kit.base, view.body);
  }
  if (view.shooter && kit?.shooter) {
    layoutTowerOverlay(view.shooter, kit.shooter, view.body);
  }
  if (view.ribbon) {
    layoutTowerRibbon(view.ribbon, view.body, level);
  }
  if (view.upgradeDot) {
    layoutUpgradeHalo(view.upgradeDot);
  }
  paintBuildingHealth(view, type, view.lastHp, level, healthBarY(view.body, view.wallTop, castleTopY));
  layoutBuildingShadow(view, type);
}

export function setCastleUpgradeDot(view: BuildingView, visible: boolean): void {
  if (!view.upgradeDot) {
    return;
  }
  view.upgradeDot.visible = visible;
  if (visible) {
    layoutUpgradeHalo(view.upgradeDot);
  }
}

export function setBuildingHealthBar(
  hpFill: Graphics,
  type: string,
  hp: number,
  barY = -GAME_CONFIG.WORLD.GRID_SIZE / 2 - 10,
  level = 1,
): void {
  const maxHp = buildingLevelStats(type, level).maxHp;
  const ratio = Math.min(1, Math.max(0, hp / maxHp));
  hpFill.clear();
  hpFill
    .rect(-BAR_WIDTH / 2, barY, BAR_WIDTH * ratio, BAR_HEIGHT)
    .fill(ratio > 0.35 ? PALETTE.status.hpGood : PALETTE.status.hpBad);
}

function layoutUpgradeHalo(halo: Graphics): void {
  const { castleGlow, castleGlowAlpha, castleGlowBlur } = GAME_CONFIG.UI;
  const cell = GAME_CONFIG.WORLD.GRID_SIZE;
  const w = cell * buildingCellsWide(BuildingType.CASTLE);
  const h = cell;
  const x = -cell / 2;
  const y = -cell / 2;
  const blur = Math.max(0, castleGlowBlur);
  const steps = Math.max(4, Math.ceil(blur) + 2);
  const stroke = Math.max(1.2, (1 + blur) / steps * 2);
  halo.clear();
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const pad = 1 + blur * t;
    halo.roundRect(x - pad, y - pad, w + pad * 2, h + pad * 2, 8 + pad * 0.2).stroke({
      width: stroke,
      color: castleGlow,
      alpha: castleGlowAlpha * (1 - t) * (1 - t),
    });
  }
}

function paintBuildingHealth(
  view: BuildingView,
  type: string,
  hp: number,
  level: number,
  barY: number,
): void {
  view.barY = barY;
  view.hpBg.position.x = view.body.x;
  view.hpBg.clear();
  view.hpBg.rect(-BAR_WIDTH / 2, barY, BAR_WIDTH, BAR_HEIGHT).fill(PALETTE.status.hpTrack);
  view.hpFill.position.x = view.body.x;
  setBuildingHealthBar(view.hpFill, type, hp, barY, level);
}

function healthBarY(body: Sprite, wallTop?: Sprite, castleTopY?: number): number {
  if (wallTop) {
    return wallTop.y - wallTop.height - 10;
  }
  if (castleTopY !== undefined) {
    return castleTopY - 10;
  }
  return body.y - body.height / 2 - 10;
}

function layoutBuildingShadow(view: BuildingView, type: string): void {
  if (type === BuildingType.WALL || type === BuildingType.DOOR) {
    view.shadow.visible = false;
    return;
  }
  view.shadow.visible = true;
  const cell = GAME_CONFIG.WORLD.GRID_SIZE;
  const wide = buildingCellsWide(type);
  const y = -cell / 2 + cell * 0.75;
  paintGroundShadow(view.shadow, buildingSpriteWidth(view) * SHADOW_WIDTH_SCALE, y);
  view.shadow.position.x = (wide - 1) * (cell / 2);
}

function buildingSpriteWidth(view: BuildingView): number {
  let width = view.body.width;
  for (const sprite of [view.towerPedestal, view.wallTop, view.castleTowers]) {
    if (sprite && sprite.visible && sprite.width > width) {
      width = sprite.width;
    }
  }
  return width;
}

function applyBuildingSprite(body: Sprite, type: string, level: number): void {
  const visual = lookupBuildingVisual(buildingVisualId(type, level));
  layoutBuildingSprite(body, visual, buildingCellsWide(type));
}

function poseTowerShooter(sprite: Sprite, aim: number): void {
  const scale = Math.abs(sprite.scale.y) || Math.abs(sprite.scale.x) || 1;
  const side = Math.cos(aim);
  let facing = sprite.scale.x < 0 ? -1 : 1;
  if (Math.abs(side) > FACE_EPS) {
    facing = side < 0 ? -1 : 1;
  }
  sprite.scale.set(facing * scale, scale);
  sprite.rotation = facing < 0 ? aim - Math.PI : aim;
}

function spriteWorld(sprite: Sprite): { x: number; y: number } {
  const parent = sprite.parent;
  return {
    x: (parent?.x ?? 0) + sprite.x,
    y: (parent?.y ?? 0) + sprite.y,
  };
}

function localToWorld(sprite: Sprite, localX: number, localY: number): { x: number; y: number } {
  const sx = localX * sprite.scale.x;
  const sy = localY * sprite.scale.y;
  const cos = Math.cos(sprite.rotation);
  const sin = Math.sin(sprite.rotation);
  const parent = sprite.parent;
  return {
    x: (parent?.x ?? 0) + sprite.x + sx * cos - sy * sin,
    y: (parent?.y ?? 0) + sprite.y + sx * sin + sy * cos,
  };
}

function restTowerShooter(sprite: Sprite): void {
  const scale = Math.abs(sprite.scale.y) || Math.abs(sprite.scale.x) || 1;
  sprite.scale.set(scale, scale);
  sprite.rotation = 0;
}

