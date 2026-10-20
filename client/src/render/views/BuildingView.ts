import { Container, Graphics, Sprite } from "pixi.js";
import { BuildingType, GAME_CONFIG, buildingCellsWide, buildingLevelStats, buildingVisualId, isCombatTower } from "@zombs/shared";
import { PALETTE } from "../palette";
import { layoutBuildingSprite, layoutTowerRibbon, lookupBuildingVisual } from "../visualRegistry";

const BAR_WIDTH = 36;
const BAR_HEIGHT = 5;
const towerShooters = new Map<string, Sprite>();

export type BuildingView = {
  root: Container;
  body: Sprite;
  ribbon?: Sprite;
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
    ...(upgradeDot ? { upgradeDot } : {}),
  };
}

export function registerTowerShooter(id: string, shooter: Sprite | undefined): void {
  if (!shooter) {
    towerShooters.delete(id);
    return;
  }
  towerShooters.set(id, shooter);
}

export function unregisterTowerShooter(id: string): void {
  towerShooters.delete(id);
}

export function aimTowerShooter(id: string, startX: number, startY: number, endX: number, endY: number): void {
  const shooter = towerShooters.get(id);
  if (!shooter) {
    return;
  }
  shooter.rotation = Math.atan2(endY - startY, endX - startX);
}

export function setBuildingAppearance(
  view: BuildingView,
  type: string,
  level: number,
): void {
  applyBuildingSprite(view.body, type, level);
  view.hpFill.position.x = view.body.x;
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

