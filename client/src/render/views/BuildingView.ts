import { BUILDING_CATALOG, BuildingType, GRID_SIZE, isBuildingType } from "@zombs/shared";
import { Container, Graphics } from "pixi.js";

const BAR_WIDTH = 36;
const BAR_HEIGHT = 5;

export type BuildingView = {
  root: Container;
  hpFill: Graphics;
  barY: number;
};

export function createBuildingView(type: string, hp: number): BuildingView {
  const root = new Container();
  const size = type === BuildingType.STASH ? GRID_SIZE * 1.4 : GRID_SIZE;
  const color = type === BuildingType.STASH ? 0xeab308 : 0x92400e;
  const stroke = type === BuildingType.STASH ? 0xa16207 : 0x451a03;

  const body = new Graphics();
  body.rect(-size / 2, -size / 2, size, size).fill(color);
  body.stroke({ width: 2, color: stroke });
  root.addChild(body);

  const barY = -size / 2 - 10;
  const hpBg = new Graphics();
  hpBg.rect(-BAR_WIDTH / 2, barY, BAR_WIDTH, BAR_HEIGHT).fill(0x1f2937);
  root.addChild(hpBg);

  const hpFill = new Graphics();
  root.addChild(hpFill);
  setBuildingHealthBar(hpFill, type, hp, barY);

  return { root, hpFill, barY };
}

export function setBuildingHealthBar(
  hpFill: Graphics,
  type: string,
  hp: number,
  barY = -GRID_SIZE / 2 - 10,
): void {
  const maxHp = isBuildingType(type) ? BUILDING_CATALOG[type].maxHp : 100;
  const ratio = Math.min(1, Math.max(0, hp / maxHp));
  hpFill.clear();
  hpFill
    .rect(-BAR_WIDTH / 2, barY, BAR_WIDTH * ratio, BAR_HEIGHT)
    .fill(ratio > 0.35 ? 0x22c55e : 0xef4444);
}
