import {
  BuildingType,
  GAME_CONFIG,
  MESSAGE,
  weaponConeRad,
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
import { playPlayerSwingAt } from "./views/PlayerView";

const FLASH_MS = 80;
const SWING_MS = 180;
const ARROW_MS = 140;
const AOE_MS = 220;
const COLLECT_MS = 220;
const LIGHTNING_MS = 180;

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
    playPlayerSwingAt(payload.x, payload.y);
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
      playPlayerSwingAt(payload.x, payload.y);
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
  if (shot.weapon === "staff") {
    spawnLightning(fx, shot);
    return;
  }
  spawnArrow(fx, shot, () => {
    if (shot.weapon === "fireball") {
      spawnAoeBurst(fx, shot.endX, shot.endY, GAME_CONFIG.WEAPONS.fireball.aoeRadius);
    }
  });
}

function spawnArrow(fx: Container, shot: ShotEvent, onArrive?: () => void): void {
  const visual = lookupWeaponVisual(
    shot.weapon === "fireball"
      ? GAME_CONFIG.WEAPONS.fireball.visualId
      : GAME_CONFIG.WEAPONS.bow.visualId,
  );
  const sprite = new Sprite(atlasTexture(visual.frame));
  sprite.anchor.set(0.5);
  sprite.width = shot.weapon === "fireball" ? 22 : 18;
  sprite.height = shot.weapon === "fireball" ? 22 : 18;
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
  if (swing.weapon === "spear") {
    spawnSpearThrust(fx, swing);
    return;
  }
  const weapon = GAME_CONFIG.WEAPONS[swing.weapon ?? "sword"];
  const visual = lookupWeaponVisual(weapon.visualId);
  const sprite = new Sprite(atlasTexture(visual.frame));
  const half = weaponConeRad(weapon.cone);
  const start = swing.aim - half;
  const end = swing.aim + half;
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

function spawnSpearThrust(fx: Container, swing: SwordSwingEvent): void {
  const weapon = GAME_CONFIG.WEAPONS.spear;
  const visual = lookupWeaponVisual(weapon.visualId);
  const sprite = new Sprite(atlasTexture(visual.frame));
  sprite.anchor.set(0.15, 0.5);
  sprite.width = visual.size;
  sprite.height = visual.size * 0.45;
  sprite.position.set(swing.x, swing.y);
  sprite.rotation = swing.aim;
  fx.addChild(sprite);

  const bolt = new Graphics();
  fx.addChild(bolt);
  const nx = Math.cos(swing.aim);
  const ny = Math.sin(swing.aim);
  const px = -ny;
  const py = nx;
  const half = Math.tan(weaponConeRad(weapon.cone)) * weapon.range;
  const started = performance.now();
  const tick = (): void => {
    if (sprite.destroyed) {
      return;
    }
    const t = Math.min(1, (performance.now() - started) / SWING_MS);
    const reach = weapon.range * (0.35 + 0.65 * t);
    sprite.position.set(swing.x + nx * reach * 0.25, swing.y + ny * reach * 0.25);
    sprite.alpha = 1 - t;
    bolt.clear();
    bolt
      .moveTo(swing.x + px * half * 0.15, swing.y + py * half * 0.15)
      .lineTo(swing.x + nx * reach, swing.y + ny * reach)
      .lineTo(swing.x - px * half * 0.15, swing.y - py * half * 0.15)
      .stroke({ width: 2, color: 0xe2e8f0, alpha: 0.85 * (1 - t) });
    if (t < 1) {
      window.requestAnimationFrame(tick);
      return;
    }
    sprite.destroy();
    bolt.destroy();
  };
  tick();
}

function spawnLightning(fx: Container, shot: ShotEvent): void {
  const points = [{ x: shot.x, y: shot.y }, { x: shot.endX, y: shot.endY }];
  if (Array.isArray(shot.chain)) {
    for (const hop of shot.chain) {
      if (typeof hop?.x === "number" && typeof hop?.y === "number") {
        points.push({ x: hop.x, y: hop.y });
      }
    }
  }
  const jagged = jaggedPath(points);
  const bolt = new Graphics();
  fx.addChild(bolt);
  const started = performance.now();
  const tick = (): void => {
    if (bolt.destroyed) {
      return;
    }
    const t = Math.min(1, (performance.now() - started) / LIGHTNING_MS);
    bolt.clear();
    const origin = jagged[0];
    if (origin) {
      bolt.moveTo(origin.x, origin.y);
      for (let i = 1; i < jagged.length; i += 1) {
        const point = jagged[i];
        if (!point) {
          continue;
        }
        bolt.lineTo(point.x, point.y);
      }
      bolt.stroke({ width: 3, color: 0xbfdbfe, alpha: 0.95 * (1 - t) });
      bolt.moveTo(origin.x, origin.y);
      for (let i = 1; i < jagged.length; i += 1) {
        const point = jagged[i];
        if (!point) {
          continue;
        }
        bolt.lineTo(point.x, point.y);
      }
      bolt.stroke({ width: 1.4, color: 0xffffff, alpha: 0.8 * (1 - t) });
    }
    if (t < 1) {
      window.requestAnimationFrame(tick);
      return;
    }
    bolt.destroy();
  };
  tick();
}

function jaggedPath(points: { x: number; y: number }[]): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    if (!a || !b) {
      continue;
    }
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const steps = 5;
    for (let s = 0; s < steps; s += 1) {
      const t = s / steps;
      const wander = s === 0 ? 0 : (Math.random() - 0.5) * 18;
      out.push({
        x: a.x + dx * t + nx * wander,
        y: a.y + dy * t + ny * wander,
      });
    }
  }
  const last = points[points.length - 1];
  if (last) {
    out.push(last);
  }
  return out;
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
