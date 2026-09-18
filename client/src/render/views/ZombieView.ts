import { zombieVisualId } from "@zombs/shared";
import { Graphics } from "pixi.js";
import { lookupZombieVisual } from "../visualRegistry";

export function createZombieView(type: number = 0): Graphics {
  const graphic = new Graphics();
  drawZombie(graphic, type);
  return graphic;
}

export function setZombieAppearance(graphic: Graphics, type: number): void {
  drawZombie(graphic, type);
}

function drawZombie(graphic: Graphics, type: number): void {
  const visual = lookupZombieVisual(zombieVisualId(type));
  graphic.clear();
  graphic.rect(-visual.size / 2, -visual.size / 2, visual.size, visual.size).fill(visual.fill);
  graphic.stroke({ width: 2, color: visual.stroke });
}
