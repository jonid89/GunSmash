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

  const body = new Graphics();
  if (type === BuildingType.TOWER) {
    body.rect(-size / 2, -size / 2, size, size).fill(0x6b7280);
    body.stroke({ width: 2, color: 0x374151 });
    body.circle(0, 0, size * 0.22).fill(0x3b82f6);
  } else if (type === BuildingType.STASH) {
    body.rect(-size / 2, -size / 2, size, size).fill(0xeab308);
    body.stroke({ width: 2, color: 0xa16207 });
  } else {
    body.rect(-size / 2, -size / 2, size, size).fill(0x92400e);
    body.stroke({ width: 2, color: 0x451a03 });
  }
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
