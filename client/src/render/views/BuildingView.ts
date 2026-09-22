import { GAME_CONFIG, buildingLevelStats, buildingVisualId } from "@zombs/shared";
import { Container, Graphics, Sprite } from "pixi.js";
import { atlasTexture, lookupBuildingVisual } from "../visualRegistry";

const BAR_WIDTH = 36;
const BAR_HEIGHT = 5;

export type BuildingView = {
  root: Container;
  body: Sprite;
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

  const barY = -size / 2 - 10;
  const hpBg = new Graphics();
  hpBg.rect(-BAR_WIDTH / 2, barY, BAR_WIDTH, BAR_HEIGHT).fill(0x1f2937);
  root.addChild(hpBg);

  const hpFill = new Graphics();
  root.addChild(hpFill);
  setBuildingHealthBar(hpFill, type, hp, barY, level);

  return { root, body, hpFill, barY, lastHp: hp, lastLevel: level };
}

export function setBuildingAppearance(
  body: Sprite,
  type: string,
  level: number,
): void {
  applyBuildingSprite(body, type, level);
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
    .fill(ratio > 0.35 ? 0x22c55e : 0xef4444);
}

function applyBuildingSprite(body: Sprite, type: string, level: number): void {
  const visual = lookupBuildingVisual(buildingVisualId(type, level));
  const size = GAME_CONFIG.WORLD.GRID_SIZE * visual.sizeScale;
  body.texture = atlasTexture(visual.frame);
  body.anchor.set(0.5);
  body.width = size;
  body.height = size;
}
