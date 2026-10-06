import { GAME_CONFIG, buildingLevelStats, buildingVisualId, isCombatTower } from "@zombs/shared";
import { Container, Graphics, Sprite } from "pixi.js";
import { PALETTE } from "../palette";
import { atlasTexture, lookupBuildingVisual, offsetToPlantBottom, towerRibbonTexture, towerRibbonTint } from "../visualRegistry";

const BAR_WIDTH = 36;
const BAR_HEIGHT = 5;
const towerShooters = new Map<string, Sprite>();

export type BuildingView = {
  root: Container;
  body: Sprite;
  ribbon?: Sprite;
  hpFill: Graphics;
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
  const visual = lookupBuildingVisual(buildingVisualId(type, level));
  const size = GAME_CONFIG.WORLD.GRID_SIZE * visual.sizeScale;

  const body = new Sprite();
  applyBuildingSprite(body, type, level);
  root.addChild(body);

  let ribbon: Sprite | undefined;
  if (isCombatTower(type)) {
    ribbon = new Sprite();
    applyTowerRibbon(ribbon, body, level);
    root.addChild(ribbon);
  }

  const barY = body.y - size / 2 - 10;
  const hpBg = new Graphics();
  hpBg.rect(-BAR_WIDTH / 2, barY, BAR_WIDTH, BAR_HEIGHT).fill(PALETTE.status.hpTrack);
  root.addChild(hpBg);

  const hpFill = new Graphics();
  root.addChild(hpFill);
  setBuildingHealthBar(hpFill, type, hp, barY, level);

  return ribbon
    ? { root, body, ribbon, hpFill, barY, lastHp: hp, lastLevel: level }
    : { root, body, hpFill, barY, lastHp: hp, lastLevel: level };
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
  if (view.ribbon) {
    applyTowerRibbon(view.ribbon, view.body, level);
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

function applyBuildingSprite(body: Sprite, type: string, level: number): void {
  const visual = lookupBuildingVisual(buildingVisualId(type, level));
  const size = GAME_CONFIG.WORLD.GRID_SIZE * visual.sizeScale;
  body.texture = atlasTexture(visual.frame);
  body.anchor.set(0.5);
  body.width = size;
  body.height = size;
  body.alpha = visual.alpha ?? 1;
  body.position.set(0, offsetToPlantBottom(size / 2, 1, GAME_CONFIG.WORLD.GRID_SIZE / 2));
}

function applyTowerRibbon(ribbon: Sprite, body: Sprite, level: number): void {
  ribbon.texture = towerRibbonTexture();
  ribbon.anchor.set(0.5);
  ribbon.width = body.width;
  ribbon.height = body.height;
  ribbon.position.copyFrom(body.position);
  ribbon.tint = towerRibbonTint(level);
}
