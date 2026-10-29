import { Graphics } from "pixi.js";

const ALPHA = 0.2;
const HEIGHT_RATIO = 0.3;

/** Static blob at plant Y. `bodyWidth` is already in world/root space. */
export function makeGroundShadow(bodyWidth: number, plantY: number): Graphics {
  const rx = Math.max(2, bodyWidth / 2);
  const ry = Math.max(2, rx * HEIGHT_RATIO);
  const shadow = new Graphics();
  shadow.ellipse(0, plantY, rx, ry).fill({ color: 0x000000, alpha: ALPHA });
  return shadow;
}
