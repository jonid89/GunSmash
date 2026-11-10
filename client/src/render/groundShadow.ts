import { Graphics } from "pixi.js";

const ALPHA = 0.2;
const HEIGHT_RATIO = 0.3;
/** Extra width vs the sprite the shadow sits under. */
export const SHADOW_WIDTH_SCALE = 1.18;

/** Static blob at plant Y. `bodyWidth` is already in world/root space. */
export function makeGroundShadow(bodyWidth: number, plantY: number): Graphics {
  const shadow = new Graphics();
  shadow.eventMode = "none";
  shadow.zIndex = -1;
  paintGroundShadow(shadow, bodyWidth, plantY);
  return shadow;
}

export function paintGroundShadow(shadow: Graphics, bodyWidth: number, plantY: number): void {
  const rx = Math.max(2, bodyWidth / 2);
  const ry = Math.max(2, rx * HEIGHT_RATIO);
  shadow.clear();
  shadow.ellipse(0, plantY, rx, ry).fill({ color: 0x000000, alpha: ALPHA });
}
