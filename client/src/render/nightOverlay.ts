import { Graphics } from "pixi.js";
import { PALETTE } from "./palette";

export function createNightOverlay(width: number, height: number): Graphics {
  const overlay = new Graphics();
  overlay.eventMode = "none";
  overlay.alpha = 0;
  resizeNightOverlay(overlay, width, height);
  return overlay;
}

export function resizeNightOverlay(
  overlay: Graphics,
  width: number,
  height: number,
): void {
  const alpha = overlay.alpha;
  overlay.clear();
  overlay.rect(0, 0, width, height);
  overlay.fill({ color: PALETTE.world.night });
  overlay.alpha = alpha;
}
