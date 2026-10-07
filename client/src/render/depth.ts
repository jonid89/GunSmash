import type { Container } from "pixi.js";

/** Larger plant Y draws on top (2.5D). */
export function setPlantDepth(target: Container, plantY: number): void {
  target.zIndex = plantY;
}
