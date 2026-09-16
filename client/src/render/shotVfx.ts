import { MESSAGE, WEAPON_RANGE, type ShotEvent } from "@zombs/shared";
import type { Room } from "@colyseus/sdk";
import { Graphics, type Container } from "pixi.js";

const FLASH_MS = 80;

export function listenForShots(room: Room, fx: Container): () => void {
  return room.onMessage(MESSAGE.SHOT, (payload: ShotEvent) => {
    if (
      typeof payload?.x !== "number" ||
      typeof payload?.y !== "number" ||
      typeof payload?.aim !== "number"
    ) {
      return;
    }
    spawnShotFlash(fx, payload);
  });
}

function spawnShotFlash(fx: Container, shot: ShotEvent): void {
  const line = new Graphics();
  const length = WEAPON_RANGE * 0.55;
  line
    .moveTo(shot.x, shot.y)
    .lineTo(
      shot.x + Math.cos(shot.aim) * length,
      shot.y + Math.sin(shot.aim) * length,
    )
    .stroke({ width: 3, color: 0xfef08a, alpha: 0.9 });
  fx.addChild(line);
  window.setTimeout(() => {
    line.destroy();
  }, FLASH_MS);
}
