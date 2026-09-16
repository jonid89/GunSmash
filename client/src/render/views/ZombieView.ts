import { Graphics } from "pixi.js";

const SIZE = 22;

export function createZombieView(): Graphics {
  const graphic = new Graphics();
  graphic.rect(-SIZE / 2, -SIZE / 2, SIZE, SIZE).fill(0xdc2626);
  graphic.stroke({ width: 2, color: 0x7f1d1d });
  return graphic;
}
