import { BuildingType, GAME_CONFIG, buildingLevelStats } from "@zombs/shared";
import { Container, Graphics } from "pixi.js";

const BAR_WIDTH = 36;
const BAR_HEIGHT = 5;
const WALL_WOOD = 0x92400e;
const WALL_WOOD_STROKE = 0x451a03;
const WALL_STONE = 0x6b7280;
const WALL_STONE_STROKE = 0x374151;

export type BuildingView = {
  root: Container;
  body: Graphics;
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
  const size = type === BuildingType.STASH ? GAME_CONFIG.WORLD.GRID_SIZE * 1.4 : GAME_CONFIG.WORLD.GRID_SIZE;

  const body = new Graphics();
  drawBuildingBody(body, type, level, size);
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
  body: Graphics,
  type: string,
  level: number,
): void {
  const size = type === BuildingType.STASH ? GAME_CONFIG.WORLD.GRID_SIZE * 1.4 : GAME_CONFIG.WORLD.GRID_SIZE;
  drawBuildingBody(body, type, level, size);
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

function drawBuildingBody(
  body: Graphics,
  type: string,
  level: number,
  size: number,
): void {
  body.clear();
  if (type === BuildingType.TOWER) {
    const upgraded = level >= 2;
    body.rect(-size / 2, -size / 2, size, size).fill(upgraded ? 0x1e3a5f : 0x6b7280);
    body.stroke({ width: 2, color: upgraded ? 0x0f172a : 0x374151 });
    body.circle(0, 0, size * (upgraded ? 0.28 : 0.22)).fill(upgraded ? 0xf59e0b : 0x3b82f6);
    if (upgraded) {
      body.circle(0, 0, size * 0.12).fill(0xfef3c7);
    }
    return;
  }
  if (type === BuildingType.STASH) {
    body.rect(-size / 2, -size / 2, size, size).fill(0xeab308);
    body.stroke({ width: 2, color: 0xa16207 });
    return;
  }
  if (type === BuildingType.WALL && level >= 2) {
    body.rect(-size / 2, -size / 2, size, size).fill(WALL_STONE);
    body.stroke({ width: 2, color: WALL_STONE_STROKE });
    return;
  }
  body.rect(-size / 2, -size / 2, size, size).fill(WALL_WOOD);
  body.stroke({ width: 2, color: WALL_WOOD_STROKE });
}
