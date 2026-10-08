import { Container, Graphics } from "pixi.js";

const FILL = 0x38bdf8;

let gfx: Graphics | undefined;

export function initRangeOverlay(world: Container): void {
  if (gfx && !gfx.destroyed) {
    return;
  }
  gfx = new Graphics();
  gfx.eventMode = "none";
  world.addChildAt(gfx, Math.min(3, world.children.length));
}

export function showBuildingRange(x: number, y: number, range: number): void {
  if (!gfx || gfx.destroyed) {
    return;
  }
  gfx.clear();
  if (range <= 0) {
    return;
  }
  gfx.circle(x, y, range).fill({ color: FILL, alpha: 0.12 }).stroke({ width: 2, color: FILL, alpha: 0.55 });
}

export function hideBuildingRange(): void {
  gfx?.clear();
}
