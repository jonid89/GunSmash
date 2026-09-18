import {
  GAME_CONFIG,
  MESSAGE,
  type CollectVfxEvent,
  type ShotEvent,
  type SwordSwingEvent,
  type TowerShotEvent,
} from "@zombs/shared";
import type { Room } from "@colyseus/sdk";
import { Graphics, type Container } from "pixi.js";
import { playHarvest, playShoot, playSwing, playTowerShoot } from "../audio";

const FLASH_MS = 80;
const SWING_MS = 140;
const COLLECT_MS = 220;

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
    playShoot();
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
      playTowerShoot();
    },
  );

  const unbindSwing = room.onMessage(
    MESSAGE.SWORD_SWING,
    (payload: SwordSwingEvent) => {
      if (
        typeof payload?.x !== "number" ||
        typeof payload?.y !== "number" ||
        typeof payload?.aim !== "number"
      ) {
        return;
      }
      spawnSwordSwing(fx, payload);
      playSwing();
    },
  );

  const unbindCollect = room.onMessage(
    MESSAGE.COLLECT_VFX,
    (payload: CollectVfxEvent) => {
      if (typeof payload?.x !== "number" || typeof payload?.y !== "number") {
        return;
      }
      spawnCollectBurst(fx, payload);
      playHarvest();
    },
  );

  return () => {
    unbindPlayer();
    unbindTower();
    unbindSwing();
    unbindCollect();
  };
}

function spawnShotFlash(fx: Container, shot: ShotEvent): void {
  const line = new Graphics();
  const length = GAME_CONFIG.WEAPONS.GUN.RANGE * 0.55;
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

function spawnSwordSwing(fx: Container, swing: SwordSwingEvent): void {
  const arc = new Graphics();
  const start = swing.aim - GAME_CONFIG.WEAPONS.SWORD.CONE_HALF;
  const end = swing.aim + GAME_CONFIG.WEAPONS.SWORD.CONE_HALF;
  arc
    .moveTo(swing.x, swing.y)
    .arc(swing.x, swing.y, GAME_CONFIG.WEAPONS.SWORD.RANGE, start, end)
    .lineTo(swing.x, swing.y)
    .fill({ color: 0xf8fafc, alpha: 0.28 })
    .stroke({ width: 3, color: 0xe2e8f0, alpha: 0.9 });
  fx.addChild(arc);
  window.setTimeout(() => {
    arc.destroy();
  }, SWING_MS);
}

function spawnCollectBurst(fx: Container, event: CollectVfxEvent): void {
  const ring = new Graphics();
  fx.addChild(ring);
  const started = performance.now();
  const tick = (): void => {
    if (ring.destroyed) {
      return;
    }
    const t = Math.min(1, (performance.now() - started) / COLLECT_MS);
    const radius = 6 + t * 22;
    ring.clear();
    ring.circle(event.x, event.y, radius).stroke({
      width: 3,
      color: 0xffffff,
      alpha: 1 - t,
    });
    if (t < 1) {
      window.requestAnimationFrame(tick);
      return;
    }
    ring.destroy();
  };
  tick();
}
