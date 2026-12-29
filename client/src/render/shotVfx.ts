import {
  BuildingType,
  GAME_CONFIG,
  MESSAGE,
  buildingLevelStats,
  isWeaponType,
  playerWeaponLevel,
  weaponConeRad,
  weaponMuzzleWorld,
  weaponStats,
  zombieDef,
  ZombieType,
  type BoomerExplodeEvent,
  type BoomerFuseEvent,
  type CollectVfxEvent,
  type PlayerInput,
  type PukeShotEvent,
  type ShotEvent,
  type SwordSwingEvent,
  type TowerShotEvent,
  type ZombieAttackEvent,
} from "@gunsmash/shared";
import type { Room } from "@colyseus/sdk";
import { ColorMatrixFilter, Container, Graphics, Sprite, Texture } from "pixi.js";
import {
  playLocal,
  playOwned,
  playWorld,
  SFX,
  sfxForHarvest,
  sfxForShot,
  sfxForSwing,
  sfxForTower,
  sfxForZombieAttack,
} from "../audio";
import { PALETTE } from "./palette";
import { atlasTexture, lookupWeaponVisual, VFX_FILES, vfxTexture } from "./visualRegistry";
import { aimTowerShooter, towerShooterMuzzleWorld } from "./views/BuildingView";
import { beginBoomerFuse, beginZombieAttack, faceZombieToward, pukeOriginWorld, PUKER_SCALE } from "./views/ZombieView";
import { playPlayerSwingAt, playPlayerHeal, closestPlayerView, findPlayerView, aimHeldWeaponAt, hideHeldWeaponFor } from "./views/PlayerView";

const FLASH_MS = 80;
const SWING_MS = 180;
const ARROW_MS = 140;
const RIFLE_BOLT_SPEED = 980;
const RIFLE_BOLT_MIN_MS = 70;
const RIFLE_BOLT_HEIGHT = 12;
const FIREBALL_SPEED = 1400;
const FIREBALL_MIN_MS = 50;
const AOE_MS = 220;
const COLLECT_MS = 220;
const LIGHTNING_MS = 180;
const PUKE_MS = 220;
const PUKE_SPLAT_MS = 420;
const FIREBALL_SIZE = 22 * (2 / 3);
const PREDICT_IGNORE_MS = 320;

let ignoreLocalSwingUntil = 0;
let ignoreLocalShotUntil = 0;
let nextPredictAt = 0;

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
    if (payload.weapon === "tank") {
      playWorld(sfxForShot(payload.weapon), payload.x, payload.y);
      return;
    }
    if (!skipLocalFx(room, payload.sessionId, ignoreLocalShotUntil)) {
      playPlayerSwingAt(
        payload.x,
        payload.y,
        payload.aim,
        coneFromWeapon(payload.weapon),
        0,
        payload.sessionId,
      );
      playOwned(sfxForShot(payload.weapon), payload.sessionId, room.sessionId, payload.x, payload.y);
    }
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
      const muzzle = payload.buildingId ? towerShooterMuzzleWorld(payload.buildingId) : undefined;
      spawnTowerShot(fx, muzzle ? { ...payload, startX: muzzle.x, startY: muzzle.y } : payload);
      playWorld(sfxForTower(payload.type), muzzle?.x ?? payload.startX, muzzle?.y ?? payload.startY);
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
      const skip = skipLocalFx(room, payload.sessionId, ignoreLocalSwingUntil);
      if (!skip) {
        spawnMeleeSwing(fx, payload);
      }
      if (payload.weapon === "potion" && !skip) {
        const healed = findPlayerView(payload.sessionId) ?? closestPlayerView(payload.x, payload.y, 48);
        if (healed) {
          playPlayerHeal(healed);
        }
      }
      if (payload.weapon !== "spear" && !skip) {
        playPlayerSwingAt(
          payload.x,
          payload.y,
          payload.aim,
          coneFromWeapon(payload.weapon),
          slashRadiusFor(payload.weapon),
          payload.sessionId,
        );
      }
      if (skip) {
        return;
      }
      if (payload.repaired) {
        playOwned(SFX.stone, payload.sessionId, room.sessionId, payload.x, payload.y);
      } else {
        const swingSfx = sfxForSwing(payload.weapon);
        if (swingSfx) {
          playOwned(swingSfx, payload.sessionId, room.sessionId, payload.x, payload.y);
        }
      }
    },
  );

  const unbindCollect = room.onMessage(
    MESSAGE.COLLECT_VFX,
    (payload: CollectVfxEvent) => {
      if (typeof payload?.x !== "number" || typeof payload?.y !== "number") {
        return;
      }
      spawnCollectBurst(fx, payload);
      playOwned(sfxForHarvest(payload.resource), payload.sessionId, room.sessionId, payload.x, payload.y);
    },
  );

  const unbindPuke = room.onMessage(MESSAGE.PUKE_SHOT, (payload: PukeShotEvent) => {
    if (
      typeof payload?.x !== "number" ||
      typeof payload?.y !== "number" ||
      typeof payload?.endX !== "number" ||
      typeof payload?.endY !== "number" ||
      typeof payload?.aim !== "number"
    ) {
      return;
    }
    if (payload.zombieId) {
      faceZombieToward(payload.zombieId, payload.endX, payload.endY);
      beginZombieAttack(payload.zombieId);
    }
    spawnRangedZombieShot(fx, payload);
    playWorld(payload.fx === "fireball" ? SFX.fireballShot : SFX.zombiePukerPuke, payload.x, payload.y);
  });

  const unbindZombieAttack = room.onMessage(MESSAGE.ZOMBIE_ATTACK, (payload: ZombieAttackEvent) => {
    if (typeof payload?.x !== "number" || typeof payload?.y !== "number") {
      return;
    }
    if (payload.id) {
      beginZombieAttack(payload.id);
    }
    playWorld(sfxForZombieAttack(payload.type ?? 0), payload.x, payload.y);
  });

  const unbindFuse = room.onMessage(MESSAGE.BOOMER_FUSE, (payload: BoomerFuseEvent) => {
    if (!payload?.id) {
      return;
    }
    const boomerType = ZombieType.BOOMER;
    if (boomerType === undefined) {
      return;
    }
    beginBoomerFuse(payload.id, zombieDef(boomerType).fuseMs ?? 800);
  });

  const unbindBoom = room.onMessage(MESSAGE.BOOMER_EXPLODE, (payload: BoomerExplodeEvent) => {
    if (typeof payload?.x !== "number" || typeof payload?.y !== "number") {
      return;
    }
    spawnAoeBurst(fx, payload.x, payload.y, payload.radius ?? 120);
  });

  return () => {
    unbindPlayer();
    unbindTower();
    unbindSwing();
    unbindCollect();
    unbindPuke();
    unbindZombieAttack();
    unbindFuse();
    unbindBoom();
  };
}

function skipLocalFx(room: Room, sessionId: string | undefined, until: number): boolean {
  return sessionId === room.sessionId && performance.now() < until;
}

export function predictLocalCombat(
  room: Room,
  fx: Container,
  input: Pick<PlayerInput, "isShooting" | "isMelee" | "isHarvesting" | "isUsingPotion" | "weapon" | "aim">,
  x: number,
  y: number,
): void {
  const player = room.state.players.get(room.sessionId) as
    | {
        hp?: number;
        maxHp?: number;
        isDead?: boolean;
        bowUnlocked?: boolean;
        fireballUnlocked?: boolean;
        staffUnlocked?: boolean;
        hammerUnlocked?: boolean;
        spearUnlocked?: boolean;
        potions?: number;
        pickaxeLevel?: number;
        bowLevel?: number;
        swordLevel?: number;
        hammerLevel?: number;
        fireballLevel?: number;
        spearLevel?: number;
        staffLevel?: number;
      }
    | undefined;
  if (!player || player.isDead || (player.hp ?? 0) <= 0) {
    return;
  }
  const now = performance.now();
  if (now < nextPredictAt) {
    return;
  }
  if (input.isShooting) {
    if (
      (input.weapon === "automaticRifle" && !player.bowUnlocked) ||
      (input.weapon === "bazooka" && !player.fireballUnlocked) ||
      (input.weapon === "sniper" && !player.staffUnlocked)
    ) {
      return;
    }
    const buff = room.state.buffs?.get(room.sessionId) as
      | { fireballShots?: number; staffShots?: number }
      | undefined;
    if (input.weapon === "bazooka" && (buff?.fireballShots ?? 0) <= 0) {
      return;
    }
    if (input.weapon === "sniper" && (buff?.staffShots ?? 0) <= 0) {
      return;
    }
    if (!isWeaponType(input.weapon)) {
      return;
    }
    const stats = weaponStats(input.weapon, playerWeaponLevel(player, input.weapon));
    nextPredictAt = now + stats.cooldown;
    ignoreLocalShotUntil = now + PREDICT_IGNORE_MS;
    playPlayerSwingAt(x, y, input.aim, coneFromWeapon(input.weapon), 0, room.sessionId);
    playLocal(sfxForShot(input.weapon));
    return;
  }
  if (input.isUsingPotion) {
    const maxHp = player.maxHp ?? GAME_CONFIG.PLAYER.MAX_HP;
    if ((player.potions ?? 0) <= 0 || (player.hp ?? 0) >= maxHp) {
      return;
    }
    nextPredictAt = now + GAME_CONFIG.ITEMS.potion.cooldown;
    ignoreLocalSwingUntil = now + PREDICT_IGNORE_MS;
    const view = findPlayerView(room.sessionId);
    if (view) {
      playPlayerHeal(view);
    }
    playPlayerSwingAt(x, y, input.aim, coneFromWeapon("potion"), 0, room.sessionId);
    playLocal(SFX.drink);
    return;
  }
  if (input.isMelee || input.isHarvesting) {
    if (input.isMelee && input.weapon === "hammer" && !player.hammerUnlocked) {
      return;
    }
    if (input.isMelee && input.weapon === "spear" && !player.spearUnlocked) {
      return;
    }
    const weapon = input.isHarvesting ? "pickaxe" : input.weapon;
    if (!isWeaponType(weapon) && weapon !== "potion") {
      return;
    }
    const cooldown = isWeaponType(weapon)
      ? weaponStats(weapon, playerWeaponLevel(player, weapon)).cooldown
      : GAME_CONFIG.ITEMS.potion.cooldown;
    nextPredictAt = now + cooldown;
    ignoreLocalSwingUntil = now + PREDICT_IGNORE_MS;
    const swing: SwordSwingEvent = {
      sessionId: room.sessionId,
      x,
      y,
      aim: input.aim,
      weapon: weapon === "pickaxe" || weapon === "beamSaber" || weapon === "hammer" || weapon === "spear" || weapon === "potion"
        ? weapon
        : "beamSaber",
    };
    spawnMeleeSwing(fx, swing);
    if (swing.weapon !== "spear") {
      playPlayerSwingAt(x, y, input.aim, coneFromWeapon(swing.weapon), slashRadiusFor(swing.weapon), room.sessionId);
    }
    const swingSfx = sfxForSwing(swing.weapon);
    if (swingSfx) {
      playLocal(swingSfx);
    }
  }
}

function coneFromWeapon(id: string | undefined): number {
  if (!id || !isWeaponType(id)) {
    return weaponConeRad(GAME_CONFIG.WEAPONS.beamSaber.cone);
  }
  return weaponConeRad(GAME_CONFIG.WEAPONS[id].cone);
}

function slashRadiusFor(id: string | undefined): number {
  if (!id || id === "spear" || !isWeaponType(id)) {
    return 0;
  }
  return Math.max(18, GAME_CONFIG.WEAPONS[id].range * 0.55);
}

function spawnRangedZombieShot(fx: Container, shot: PukeShotEvent): void {
  if (shot.fx === "fireball") {
    const origin = pukeOriginWorld(shot.zombieId, true) ?? { x: shot.x, y: shot.y };
    spawnFirebolt(
      fx,
      origin.x,
      origin.y,
      shot.endX,
      shot.endY,
      PALETTE.fx.warlockBall,
      PALETTE.fx.warlockFire,
      fireballTravelMs(origin.x, origin.y, shot.endX, shot.endY),
    );
    return;
  }
  spawnPuke(fx, shot);
}

function spawnPuke(fx: Container, shot: PukeShotEvent): void {
  const sprite = new Sprite(atlasTexture("zombiePuker_puke.png"));
  sprite.anchor.set(0.5);
  const texW = Math.max(1, sprite.texture.width);
  const texH = Math.max(1, sprite.texture.height);
  const unit = 0.25 * PUKER_SCALE;
  const halfW = texW * unit;
  const halfH = texH * unit;
  const origin = pukeOriginWorld(shot.zombieId) ?? { x: shot.x, y: shot.y };
  const aim = Math.atan2(shot.endY - origin.y, shot.endX - origin.x);
  sprite.tint = PALETTE.fx.puke;
  sprite.width = halfW * 4;
  sprite.height = halfH;
  sprite.anchor.set(0, 0.5);
  sprite.rotation = aim;
  sprite.position.set(origin.x, origin.y);
  fx.addChild(sprite);
  const started = performance.now();
  const fly = (): void => {
    if (sprite.destroyed) {
      return;
    }
    const t = Math.min(1, (performance.now() - started) / PUKE_MS);
    sprite.position.set(
      origin.x + (shot.endX - origin.x) * t,
      origin.y + (shot.endY - origin.y) * t,
    );
    if (t < 1) {
      window.requestAnimationFrame(fly);
      return;
    }
    sprite.anchor.set(0.5);
    sprite.rotation = 0;
    sprite.width = halfW;
    sprite.height = halfH;
    const splatStart = performance.now();
    const splatY = shot.endY;
    const splat = (): void => {
      if (sprite.destroyed) {
        return;
      }
      const u = Math.min(1, (performance.now() - splatStart) / PUKE_SPLAT_MS);
      sprite.alpha = 1 - u;
      sprite.position.set(shot.endX, splatY + u * 36);
      if (u < 1) {
        window.requestAnimationFrame(splat);
        return;
      }
      sprite.destroy();
    };
    splat();
  };
  fly();
}

function playerShotOrigin(shot: ShotEvent): { x: number; y: number } {
  if (shot.weapon === "tank") {
    return { x: shot.x, y: shot.y };
  }
  const view = findPlayerView(shot.sessionId) ?? closestPlayerView(shot.x, shot.y, 64);
  if (!view) {
    return { x: shot.x, y: shot.y };
  }
  return weaponMuzzleWorld(view.x, view.y, shot.aim, shot.weapon);
}

function spawnPlayerShot(fx: Container, shot: ShotEvent): void {
  const origin = playerShotOrigin(shot);
  const aimed = { ...shot, x: origin.x, y: origin.y };
  if (shot.weapon === "sniper") {
    spawnBeam(fx, aimed, 0x7dd3fc);
    return;
  }
  if (shot.weapon === "bazooka") {
    const view = findPlayerView(shot.sessionId) ?? closestPlayerView(shot.x, shot.y, 64);
    if (view) {
      aimHeldWeaponAt(view, shot.aim);
    }
    spawnFirebolt(
      fx,
      origin.x,
      origin.y,
      shot.endX,
      shot.endY,
      PALETTE.fx.fireballBall,
      PALETTE.fx.fireballFire,
      fireballTravelMs(origin.x, origin.y, shot.endX, shot.endY),
      () => {
        spawnAoeBurst(fx, shot.endX, shot.endY, GAME_CONFIG.WEAPONS.bazooka.aoeRadius);
      },
    );
    return;
  }
  spawnRifleBolt(fx, aimed);
}

function spawnRifleBolt(fx: Container, shot: ShotEvent): void {
  const texture = vfxTexture(VFX_FILES.rifleRay);
  if (texture === Texture.EMPTY || texture.width <= 1) {
    spawnBeam(fx, shot, 0x38bdf8);
    return;
  }
  const sprite = new Sprite(texture);
  const dx = shot.endX - shot.x;
  const dy = shot.endY - shot.y;
  const dist = Math.max(18, Math.hypot(dx, dy));
  const travelMs = Math.max(RIFLE_BOLT_MIN_MS, (dist / RIFLE_BOLT_SPEED) * 1000);
  sprite.anchor.set(0.5);
  sprite.rotation = Math.atan2(dy, dx);
  sprite.height = RIFLE_BOLT_HEIGHT;
  sprite.width = RIFLE_BOLT_HEIGHT * (Math.max(1, texture.width) / Math.max(1, texture.height));
  sprite.position.set(shot.x, shot.y);
  fx.addChild(sprite);
  const started = performance.now();
  const tick = (): void => {
    if (sprite.destroyed) {
      return;
    }
    const t = Math.min(1, (performance.now() - started) / travelMs);
    sprite.position.set(shot.x + dx * t, shot.y + dy * t);
    if (t < 1) {
      window.requestAnimationFrame(tick);
      return;
    }
    sprite.destroy();
  };
  tick();
}

function spawnBeam(fx: Container, shot: ShotEvent, color: number): void {
  const beam = new Graphics();
  beam.moveTo(shot.x, shot.y).lineTo(shot.endX, shot.endY).stroke({ width: 3, color, alpha: 0.95 });
  fx.addChild(beam);
  const started = performance.now();
  const tick = (): void => {
    if (beam.destroyed) {
      return;
    }
    const t = Math.min(1, (performance.now() - started) / 120);
    beam.alpha = 1 - t;
    if (t < 1) {
      window.requestAnimationFrame(tick);
      return;
    }
    beam.destroy();
  };
  tick();
}

function spawnTowerShot(fx: Container, shot: TowerShotEvent): void {
  if (shot.type === BuildingType.MAGE_TOWER) {
    spawnTowerLaser(fx, shot);
    return;
  }
  if (shot.type === BuildingType.CANNON_TOWER) {
    spawnFirebolt(
      fx,
      shot.startX,
      shot.startY,
      shot.endX,
      shot.endY,
      PALETTE.fx.cannonBall,
      PALETTE.fx.fireballFire,
      ARROW_MS,
      () => {
        spawnAoeBurst(
          fx,
          shot.endX,
          shot.endY,
          buildingLevelStats(BuildingType.CANNON_TOWER, 1).aoeRadius ?? 70,
        );
      },
    );
    return;
  }
  spawnTowerProjectile(fx, shot);
}

function spawnTowerProjectile(
  fx: Container,
  shot: TowerShotEvent,
): void {
  const visual = lookupWeaponVisual("arrow00");
  const sprite = new Sprite(atlasTexture(visual.frame));
  const aim = Math.atan2(shot.endY - shot.startY, shot.endX - shot.startX);
  const texW = Math.max(1, sprite.texture.width);
  const texH = Math.max(1, sprite.texture.height);
  sprite.anchor.set(0.5);
  sprite.height = visual.size;
  sprite.width = visual.size * (texW / texH);
  sprite.rotation = aim + Math.PI / 2;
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
  };
  tick();
}

function fireballTravelMs(startX: number, startY: number, endX: number, endY: number): number {
  const dist = Math.hypot(endX - startX, endY - startY);
  return Math.max(FIREBALL_MIN_MS, (dist / FIREBALL_SPEED) * 1000);
}

function spawnFirebolt(
  fx: Container,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  ballTint: number,
  fireTint: number,
  travelMs: number,
  onArrive?: () => void,
): void {
  const bolt = new Container();
  const fire = new Sprite(vfxTexture(VFX_FILES.fireballFire));
  const ball = new Sprite(vfxTexture(VFX_FILES.fireballBall));
  const scale = FIREBALL_SIZE / Math.max(1, ball.texture.width);
  fire.anchor.set(1, 0.5);
  ball.anchor.set(1, 0.5);
  fire.width = fire.texture.width * scale;
  fire.height = fire.texture.height * scale;
  ball.width = ball.texture.width * scale;
  ball.height = ball.texture.height * scale;
  tintGrayscaleSprite(fire, fireTint);
  tintGrayscaleSprite(ball, ballTint);
  bolt.addChild(fire, ball);
  const aim = Math.atan2(endY - startY, endX - startX);
  bolt.rotation = aim;
  bolt.position.set(startX, startY);
  fx.addChild(bolt);
  const started = performance.now();
  const tick = (): void => {
    if (bolt.destroyed) {
      return;
    }
    const t = Math.min(1, (performance.now() - started) / travelMs);
    bolt.position.set(startX + (endX - startX) * t, startY + (endY - startY) * t);
    if (t < 1) {
      window.requestAnimationFrame(tick);
      return;
    }
    bolt.destroy();
    onArrive?.();
  };
  tick();
}

function tintGrayscaleSprite(sprite: Sprite, color: number): void {
  sprite.tint = color;
  const filter = new ColorMatrixFilter();
  filter.tint(color);
  sprite.filters = [filter];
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
    ring.circle(x, y, 8 + t * radius).fill({ color: PALETTE.fx.fire, alpha: 0.45 * (1 - t) });
    ring.circle(x, y, 8 + t * radius).stroke({ width: 3, color: PALETTE.fx.fireEdge, alpha: 0.9 * (1 - t) });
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
    .stroke({ width: 2, color: PALETTE.fx.arrow, alpha: 0.95 });
  fx.addChild(line);
  window.setTimeout(() => {
    line.destroy();
  }, FLASH_MS);
}

function spawnMeleeSwing(fx: Container, swing: SwordSwingEvent): void {
  if (swing.weapon === "spear") {
    spawnSpearThrust(fx, swing);
  }
}

function spawnSpearThrust(fx: Container, swing: SwordSwingEvent): void {
  const weapon = GAME_CONFIG.WEAPONS.spear;
  const visual = lookupWeaponVisual(weapon.visualId);
  const sprite = new Sprite(atlasTexture(visual.frame));
  const texW = Math.max(1, sprite.texture.width);
  const texH = Math.max(1, sprite.texture.height);
  const width = 22 * weapon.heldScale * GAME_CONFIG.PLAYER.SPRITE_SCALE;
  sprite.anchor.set(0.5, 1);
  sprite.width = width;
  sprite.height = width * (texH / texW);
  sprite.rotation = swing.aim + Math.PI / 2;
  const nx = Math.cos(swing.aim);
  const ny = Math.sin(swing.aim);
  sprite.position.set(swing.x, swing.y);
  fx.addChild(sprite);
  const holder = findPlayerView(swing.sessionId) ?? closestPlayerView(swing.x, swing.y);
  if (holder) {
    hideHeldWeaponFor(holder, SWING_MS);
  }
  const reach = sprite.height;
  const started = performance.now();
  const tick = (): void => {
    if (sprite.destroyed) {
      return;
    }
    const t = Math.min(1, (performance.now() - started) / SWING_MS);
    const dist = reach * 0.35 * t;
    sprite.position.set(swing.x + nx * dist, swing.y + ny * dist);
    sprite.alpha = 1 - t * 0.2;
    if (t < 1) {
      window.requestAnimationFrame(tick);
      return;
    }
    sprite.destroy();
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
      bolt.stroke({ width: 3, color: PALETTE.fx.lightning, alpha: 0.95 * (1 - t) });
      bolt.moveTo(origin.x, origin.y);
      for (let i = 1; i < jagged.length; i += 1) {
        const point = jagged[i];
        if (!point) {
          continue;
        }
        bolt.lineTo(point.x, point.y);
      }
      bolt.stroke({ width: 1.4, color: PALETTE.fx.lightningCore, alpha: 0.8 * (1 - t) });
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
      color: PALETTE.fx.collect,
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
