import { Container, Graphics, Sprite } from "pixi.js";
import { BuildingType, GAME_CONFIG, buildingCellsWide, buildingLevelStats, buildingVisualId, isCombatTower } from "@zombs/shared";
import { PALETTE } from "../palette";
import {
  layoutBuildingSprite,
  layoutTowerOverlay,
  layoutTowerRibbon,
  lookupBuildingVisual,
  towerOverlayKit,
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
  body: Sprite;
  ribbon?: Sprite;
  shooter?: Sprite;
  weaponBase?: Sprite;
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
  applyBuildingSprite(body, type, level);
  root.addChild(body);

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

  let ribbon: Sprite | undefined;
  if (isCombatTower(type) || type === BuildingType.CASTLE) {
    ribbon = new Sprite();
    layoutTowerRibbon(ribbon, body, level, type === BuildingType.CASTLE);
    root.addChild(ribbon);
  }

  const barY = body.y - body.height / 2 - 10;
  const hpBg = new Graphics();
  hpBg.position.x = body.x;
  hpBg.rect(-BAR_WIDTH / 2, barY, BAR_WIDTH, BAR_HEIGHT).fill(PALETTE.status.hpTrack);
  root.addChild(hpBg);

  const hpFill = new Graphics();
  hpFill.position.x = body.x;
  root.addChild(hpFill);
  setBuildingHealthBar(hpFill, type, hp, barY, level);

  let upgradeDot: Graphics | undefined;
  if (type === BuildingType.CASTLE) {
    upgradeDot = new Graphics();
    upgradeDot.visible = false;
    root.addChildAt(upgradeDot, 0);
    layoutUpgradeHalo(upgradeDot);
  }

  return {
    root,
    body,
    hpFill,
    barY,
    lastHp: hp,
    lastLevel: level,
    ...(ribbon ? { ribbon } : {}),
    ...(shooter ? { shooter } : {}),
    ...(weaponBase ? { weaponBase } : {}),
    ...(upgradeDot ? { upgradeDot } : {}),
  };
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
  applyBuildingSprite(view.body, type, level);
  view.hpFill.position.x = view.body.x;
  const kit = towerOverlayKit(type);
  if (view.weaponBase && kit?.base) {
    layoutTowerOverlay(view.weaponBase, kit.base, view.body);
  }
  if (view.shooter && kit?.shooter) {
    layoutTowerOverlay(view.shooter, kit.shooter, view.body);
  }
  if (view.ribbon) {
    layoutTowerRibbon(view.ribbon, view.body, level, type === BuildingType.CASTLE);
  }
  if (view.upgradeDot) {
    layoutUpgradeHalo(view.upgradeDot);
  }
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

