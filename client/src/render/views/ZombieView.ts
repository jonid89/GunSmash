import { ZombieType } from "@zombs/shared";
import { Graphics } from "pixi.js";

export function createZombieView(type: number = ZombieType.NORMAL): Graphics {
  const graphic = new Graphics();
  drawZombie(graphic, type);
  return graphic;
}

export function setZombieAppearance(graphic: Graphics, type: number): void {
  drawZombie(graphic, type);
}

function drawZombie(graphic: Graphics, type: number): void {
  const size =
    type === ZombieType.TANK ? 32 : type === ZombieType.FAST ? 16 : 22;
  const fill =
    type === ZombieType.TANK
      ? 0x7c3aed
      : type === ZombieType.FAST
        ? 0xf97316
        : 0xdc2626;
  const stroke =
    type === ZombieType.TANK
      ? 0x4c1d95
      : type === ZombieType.FAST
        ? 0x9a3412
        : 0x7f1d1d;
  graphic.clear();
  graphic.rect(-size / 2, -size / 2, size, size).fill(fill);
  graphic.stroke({ width: 2, color: stroke });
}
