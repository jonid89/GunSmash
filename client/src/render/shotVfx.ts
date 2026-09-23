import {
  BuildingType,
  GAME_CONFIG,
  MESSAGE,
  type CollectVfxEvent,
  type ShotEvent,
  type SwordSwingEvent,
  type TowerShotEvent,
} from "@zombs/shared";
import type { Room } from "@colyseus/sdk";
import { Graphics, Sprite, type Container } from "pixi.js";
import { playHarvest, playShoot, playSwing, playTowerShoot } from "../audio";
import { atlasTexture, lookupWeaponVisual } from "./visualRegistry";
import { aimTowerShooter } from "./views/BuildingView";

const FLASH_MS = 80;
const SWING_MS = 180;
const ARROW_MS = 140;
const AOE_MS = 220;
const COLLECT_MS = 220;

export function listenForShots(room: Room, fx: Container): () => void {
  const unbindPlayer = room.onMessage(MESSAGE.SHOT, (payload: ShotEvent) => {
    if (
      typeof payload?.x !== "number" ||
      typeof payload?.y !== "number" ||
      typeof payload?.aim !== "number" ||
      typeof payload?.endX !== "number" ||
      typeof payload?.endY !== "number"
    ) {
      return;
    }
    spawnPlayerShot(fx, payload);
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
      if (payload.buildingId) {
        aimTowerShooter(payload.buildingId, payload.startX, payload.startY, payload.endX, payload.endY);
      }
      spawnTowerShot(fx, payload);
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
      spawnMeleeSwing(fx, payload);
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

function spawnPlayerShot(fx: Container, shot: ShotEvent): void {
  spawnArrow(fx, shot, () => {
    if (shot.weapon === "bomb") {
      spawnAoeBurst(fx, shot.endX, shot.endY, GAME_CONFIG.WEAPONS.bomb.aoeRadius);
    }
  });
}

function spawnArrow(fx: Container, shot: ShotEvent, onArrive?: () => void): void {
  const visual = lookupWeaponVisual(
    shot.weapon === "bomb" ? GAME_CONFIG.WEAPONS.bomb.visualId : GAME_CONFIG.WEAPONS.bow.visualId,
  );
  const sprite = new Sprite(atlasTexture(visual.frame));
  sprite.anchor.set(0.5);
  sprite.width = shot.weapon === "bomb" ? 22 : 18;
  sprite.height = shot.weapon === "bomb" ? 22 : 18;
  sprite.rotation = shot.aim;
  sprite.position.set(shot.x, shot.y);
  fx.addChild(sprite);
  const started = performance.now();
  const tick = (): void => {
    if (sprite.destroyed) {
      return;
    }
    const t = Math.min(1, (performance.now() - started) / ARROW_MS);
    sprite.position.set(
      shot.x + (shot.endX - shot.x) * t,
      shot.y + (shot.endY - shot.y) * t,
    );
    sprite.alpha = 1 - t * 0.2;
    if (t < 1) {
      window.requestAnimationFrame(tick);
      return;
    }
    sprite.destroy();
    onArrive?.();
  };
  tick();
}

function spawnTowerShot(fx: Container, shot: TowerShotEvent): void {
  if (shot.type === BuildingType.MAGE_TOWER) {
    spawnTowerLaser(fx, shot);
    return;
  }
  spawnTowerProjectile(fx, shot, () => {
    if (shot.type === BuildingType.CANNON_TOWER) {
      spawnAoeBurst(fx, shot.endX, shot.endY, GAME_CONFIG.BUILDINGS.cannonTower.levels[1].aoeRadius);
    }
  });
}

function spawnTowerProjectile(
  fx: Container,
  shot: TowerShotEvent,
  onArrive?: () => void,
): void {
  const visual = lookupWeaponVisual(GAME_CONFIG.WEAPONS.bow.visualId);
  const sprite = new Sprite(atlasTexture(visual.frame));
  const aim = Math.atan2(shot.endY - shot.startY, shot.endX - shot.startX);
  sprite.anchor.set(0.5);
  sprite.width = shot.type === BuildingType.CANNON_TOWER ? 22 : 16;
  sprite.height = shot.type === BuildingType.CANNON_TOWER ? 22 : 16;
  sprite.rotation = aim;
  sprite.position.set(shot.startX, shot.startY);
  fx.addChild(sprite);
  const started = performance.now();
  const tick = (): void => {
    if (sprite.destroyed) {
      return;
    }
    const t = Math.min(1, (performance.now() - started) / ARROW_MS);
    sprite.position.set(
      shot.startX + (shot.endX - shot.startX) * t,
      shot.startY + (shot.endY - shot.startY) * t,
    );
    if (t < 1) {
      window.requestAnimationFrame(tick);
      return;
    }
    sprite.destroy();
    onArrive?.();
  };
  tick();
}

function spawnAoeBurst(fx: Container, x: number, y: number, radius: number): void {
  const ring = new Graphics();
  fx.addChild(ring);
  const started = performance.now();
  const tick = (): void => {
    if (ring.destroyed) {
      return;
    }
    const t = Math.min(1, (performance.now() - started) / AOE_MS);
    ring.clear();
    ring.circle(x, y, 8 + t * radius).fill({ color: 0xf97316, alpha: 0.45 * (1 - t) });
    ring.circle(x, y, 8 + t * radius).stroke({ width: 3, color: 0xfbbf24, alpha: 0.9 * (1 - t) });
    if (t < 1) {
      window.requestAnimationFrame(tick);
      return;
    }
    ring.destroy();
  };
  tick();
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

function spawnMeleeSwing(fx: Container, swing: SwordSwingEvent): void {
  const weapon = GAME_CONFIG.WEAPONS[swing.weapon ?? "sword"];
  const visual = lookupWeaponVisual(weapon.visualId);
  const sprite = new Sprite(atlasTexture(visual.frame));
  const start = swing.aim - weapon.cone;
  const end = swing.aim + weapon.cone;
  sprite.anchor.set(0.15, 0.5);
  sprite.width = visual.size;
  sprite.height = visual.size;
  sprite.position.set(swing.x, swing.y);
  sprite.rotation = start;
  fx.addChild(sprite);
  const started = performance.now();
  const tick = (): void => {
    if (sprite.destroyed) {
      return;
    }
    const t = Math.min(1, (performance.now() - started) / SWING_MS);
    sprite.rotation = start + (end - start) * t;
    sprite.alpha = 1 - t;
    if (t < 1) {
      window.requestAnimationFrame(tick);
      return;
    }
    sprite.destroy();
  };
  tick();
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
