import { MESSAGE, WEAPON_RANGE, type ShotEvent, type TowerShotEvent } from "@zombs/shared";
import type { Room } from "@colyseus/sdk";
import { Graphics, type Container } from "pixi.js";

const FLASH_MS = 80;

export function listenForShots(room: Room, fx: Container): () => void {
  const unbindPlayer = room.onMessage(MESSAGE.SHOT, (payload: ShotEvent) => {
    if (
      typeof payload?.x !== "number" ||
      typeof payload?.y !== "number" ||
      typeof payload?.aim !== "number"
    ) {
      return;
    }
    spawnShotFlash(fx, payload);
  });

  const unbindTower = room.onMessage(
    MESSAGE.TOWER_SHOT,
    (payload: TowerShotEvent) => {
      if (
        typeof payload?.startX !== "number" ||
        typeof payload?.startY !== "number" ||
        typeof payload?.endX !== "number" ||
        typeof payload?.endY !== "number"
      ) {
        return;
      }
      spawnTowerLaser(fx, payload);
    },
  );

  return () => {
    unbindPlayer();
    unbindTower();
  };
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

function spawnTowerLaser(fx: Container, shot: TowerShotEvent): void {
  const line = new Graphics();
  line
    .moveTo(shot.startX, shot.startY)
    .lineTo(shot.endX, shot.endY)
    .stroke({ width: 2, color: 0x60a5fa, alpha: 0.95 });
  fx.addChild(line);
  window.setTimeout(() => {
    line.destroy();
  }, FLASH_MS);
}
