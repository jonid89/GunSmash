import {
  GAME_CONFIG,
  clampToMap,
  firstMapObstacleHit,
  mapObstacleBlocks,
  mapSegmentBlocked,
  playerHalfLen,
  playerRadius,
  rayHitsCapsule,
  resolveCapsuleCapsule,
  separateCapsuleFromMap,
  type ShotEvent,
} from "@gunsmash/shared";
import type { GameState } from "../state/GameState.js";
import type { Player } from "../state/Player.js";
import { Tank } from "../state/Tank.js";
import type { SpatialHash } from "./spatialHash.js";
import { playerCanAct } from "./death.js";
import type { RegenContext } from "./regen.js";
import { markPlayerDamaged } from "./regen.js";

const TANKS = GAME_CONFIG.TANKS;
const DT = 1 / GAME_CONFIG.WORLD.TICK_RATE;
const PLAYER_HIT_RADIUS = GAME_CONFIG.PLAYER.HIT_RADIUS;

export type TankContext = {
  nextId: number;
  nextSpawnAt: number;
  cooldowns: Map<string, number>;
  wanderUntil: Map<string, number>;
  wanderX: Map<string, number>;
  wanderY: Map<string, number>;
};

export function createTankContext(now = Date.now()): TankContext {
  return {
    nextId: 0,
    nextSpawnAt: now + TANKS.FIRST_SPAWN_MS,
    cooldowns: new Map(),
    wanderUntil: new Map(),
    wanderX: new Map(),
    wanderY: new Map(),
  };
}

export function clearTanks(state: GameState, hash: SpatialHash, ctx: TankContext): void {
  for (const id of [...state.tanks.keys()]) {
    hash.remove(id);
    state.tanks.delete(id);
  }
  ctx.cooldowns.clear();
  ctx.wanderUntil.clear();
  ctx.wanderX.clear();
  ctx.wanderY.clear();
  ctx.nextSpawnAt = Date.now() + TANKS.FIRST_SPAWN_MS;
}

export function tickTanks(
  state: GameState,
  hash: SpatialHash,
  ctx: TankContext,
  godMode: Set<string>,
  regen: RegenContext,
  lastHitBy: Map<string, string>,
  lastHitWeapon: Map<string, string>,
): ShotEvent[] {
  const now = Date.now();
  if (state.tanksEnabled) {
    maybeSpawnTank(state, hash, ctx, now);
  }
  const shots: ShotEvent[] = [];
  for (const [id, tank] of state.tanks) {
    if (tank.hp <= 0) {
      destroyTank(state, hash, ctx, id);
      continue;
    }
    const target = nearestLivingPlayer(state, tank.x, tank.y);
    moveTank(state, hash, ctx, tank, id, target, now);
    const cooldown = Math.max(0, (ctx.cooldowns.get(id) ?? 0) - DT);
    ctx.cooldowns.set(id, cooldown);
    if (!target || cooldown > 0) {
      continue;
    }
    const shot = tryShoot(state, tank, id, target, godMode, regen, lastHitBy, lastHitWeapon);
    if (shot) {
      ctx.cooldowns.set(id, TANKS.COOLDOWN_MS / 1000);
      shots.push(shot);
    }
  }
  return shots;
}

export function damageTank(
  state: GameState,
  hash: SpatialHash,
  ctx: TankContext,
  tankId: string,
  damage: number,
): void {
  const tank = state.tanks.get(tankId);
  if (!tank) {
    return;
  }
  tank.hp = Math.max(0, tank.hp - damage);
  if (tank.hp <= 0) {
    destroyTank(state, hash, ctx, tankId);
  }
}

export function spawnTankNow(state: GameState, hash: SpatialHash, ctx: TankContext): boolean {
  const spot = pickTankSpawn(state);
  if (!spot) {
    return false;
  }
  placeTank(state, hash, ctx, spot.x, spot.y);
  return true;
}

export function setTanksEnabled(
  state: GameState,
  hash: SpatialHash,
  ctx: TankContext,
  enabled: boolean,
): void {
  state.tanksEnabled = enabled;
  if (!enabled) {
    clearTanks(state, hash, ctx);
    return;
  }
  ctx.nextSpawnAt = Date.now() + TANKS.FIRST_SPAWN_MS;
}

function maybeSpawnTank(state: GameState, hash: SpatialHash, ctx: TankContext, now: number): void {
  if (state.tanks.size >= TANKS.MAX_ALIVE || now < ctx.nextSpawnAt) {
    return;
  }
  if (!spawnTankNow(state, hash, ctx)) {
    ctx.nextSpawnAt = now + 1500;
    return;
  }
  ctx.nextSpawnAt = now + randomSpawnDelay();
}

function placeTank(state: GameState, hash: SpatialHash, ctx: TankContext, x: number, y: number): void {
  const id = `tank${ctx.nextId}`;
  ctx.nextId += 1;
  const tank = new Tank();
  tank.id = id;
  tank.x = x;
  tank.y = y;
  tank.aim = Math.random() * Math.PI * 2;
  tank.hp = TANKS.HP;
  state.tanks.set(id, tank);
  hash.upsertTank(id, tank.x, tank.y, TANKS.HIT_RADIUS);
  ctx.cooldowns.set(id, 0.4);
}

function pickTankSpawn(state: GameState): { x: number; y: number } | undefined {
  const map = GAME_CONFIG.WORLD.MAP;
  const margin = TANKS.SPAWN_MARGIN;
  const pad = TANKS.RADIUS + 6;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const x = map.minX + margin + Math.random() * (map.width - margin * 2);
    const y = map.minY + margin + Math.random() * (map.height - margin * 2);
    if (mapObstacleBlocks(x, y, pad)) {
      continue;
    }
    if (tooCloseToPlayers(state, x, y)) {
      continue;
    }
    return { x, y };
  }
  return undefined;
}

function tooCloseToPlayers(state: GameState, x: number, y: number): boolean {
  for (const player of state.players.values()) {
    if (!playerCanAct(player)) {
      continue;
    }
    if (Math.hypot(player.x - x, player.y - y) < TANKS.SPAWN_PLAYER_GAP) {
      return true;
    }
  }
  return false;
}

function nearestLivingPlayer(state: GameState, x: number, y: number): Player | undefined {
  let best: Player | undefined;
  let bestDist: number = TANKS.AGGRO_RANGE;
  for (const player of state.players.values()) {
    if (!playerCanAct(player)) {
      continue;
    }
    const dist = Math.hypot(player.x - x, player.y - y);
    if (dist < bestDist) {
      best = player;
      bestDist = dist;
    }
  }
  return best;
}

function moveTank(
  state: GameState,
  hash: SpatialHash,
  ctx: TankContext,
  tank: Tank,
  id: string,
  target: Player | undefined,
  now: number,
): void {
  let destX = tank.x;
  let destY = tank.y;
  if (target) {
    const dx = target.x - tank.x;
    const dy = target.y - tank.y;
    const dist = Math.hypot(dx, dy) || 1;
    tank.aim = Math.atan2(dy, dx);
    if (dist > TANKS.PREFERRED_RANGE) {
      destX = tank.x + (dx / dist) * TANKS.SPEED * DT;
      destY = tank.y + (dy / dist) * TANKS.SPEED * DT;
    } else if (dist < TANKS.PREFERRED_RANGE * 0.55) {
      destX = tank.x - (dx / dist) * TANKS.SPEED * DT;
      destY = tank.y - (dy / dist) * TANKS.SPEED * DT;
    }
  } else {
    const wander = wanderTarget(state, ctx, tank, id, now);
    const dx = wander.x - tank.x;
    const dy = wander.y - tank.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 8) {
      tank.aim = Math.atan2(dy, dx);
      destX = tank.x + (dx / dist) * TANKS.SPEED * DT;
      destY = tank.y + (dy / dist) * TANKS.SPEED * DT;
    }
  }
  const clamped = clampToMap(destX, destY);
  const separated = separateTank(state, hash, id, clamped.x, clamped.y);
  tank.x = separated.x;
  tank.y = separated.y;
  hash.upsertTank(id, tank.x, tank.y, TANKS.HIT_RADIUS);
}

function separateTank(
  state: GameState,
  hash: SpatialHash,
  tankId: string,
  x: number,
  y: number,
): { x: number; y: number } {
  let nextX = x;
  let nextY = y;
  const self = { x: nextX, y: nextY, radius: TANKS.RADIUS, halfLen: 0 };
  for (const otherId of hash.nearbyPlayerIds(nextX, nextY, TANKS.RADIUS + playerRadius() + playerHalfLen() + 8)) {
    const player = state.players.get(otherId);
    if (!player || !playerCanAct(player)) {
      continue;
    }
    const resolved = resolveCapsuleCapsule(self, {
      x: player.x,
      y: player.y,
      radius: playerRadius(),
      halfLen: playerHalfLen(),
    });
    nextX = resolved.x;
    nextY = resolved.y;
    self.x = nextX;
    self.y = nextY;
  }
  for (const otherId of hash.nearbyTankIds(nextX, nextY, TANKS.RADIUS * 2 + 8)) {
    if (otherId === tankId) {
      continue;
    }
    const other = state.tanks.get(otherId);
    if (!other || other.hp <= 0) {
      continue;
    }
    const resolved = resolveCapsuleCapsule(self, {
      x: other.x,
      y: other.y,
      radius: TANKS.RADIUS,
      halfLen: 0,
    });
    nextX = resolved.x;
    nextY = resolved.y;
    self.x = nextX;
    self.y = nextY;
  }
  return separateCapsuleFromMap({ x: nextX, y: nextY, radius: TANKS.RADIUS, halfLen: 0 });
}

function wanderTarget(
  state: GameState,
  ctx: TankContext,
  tank: Tank,
  id: string,
  now: number,
): { x: number; y: number } {
  if ((ctx.wanderUntil.get(id) ?? 0) > now) {
    return { x: ctx.wanderX.get(id) ?? tank.x, y: ctx.wanderY.get(id) ?? tank.y };
  }
  const spot = pickTankSpawn(state) ?? { x: tank.x, y: tank.y };
  ctx.wanderX.set(id, spot.x);
  ctx.wanderY.set(id, spot.y);
  ctx.wanderUntil.set(id, now + 1800 + Math.random() * 1600);
  return spot;
}

function tryShoot(
  state: GameState,
  tank: Tank,
  tankId: string,
  target: Player,
  godMode: Set<string>,
  regen: RegenContext,
  lastHitBy: Map<string, string>,
  lastHitWeapon: Map<string, string>,
): ShotEvent | undefined {
  const muzzle = tankMuzzle(tank);
  const dx = target.x - muzzle.x;
  const dy = target.y - muzzle.y;
  const dist = Math.hypot(dx, dy);
  if (dist > TANKS.RANGE) {
    return undefined;
  }
  const aim = Math.atan2(dy, dx);
  tank.aim = aim;
  if (mapSegmentBlocked(muzzle.x, muzzle.y, target.x, target.y)) {
    return undefined;
  }
  const dirX = Math.cos(aim);
  const dirY = Math.sin(aim);
  const hitT = firstPlayerHit(state, muzzle.x, muzzle.y, dirX, dirY, TANKS.RANGE, godMode);
  let endX = muzzle.x + dirX * TANKS.RANGE;
  let endY = muzzle.y + dirY * TANKS.RANGE;
  const obstacleT = firstMapObstacleHit(muzzle.x, muzzle.y, dirX, dirY, TANKS.RANGE);
  if (obstacleT !== undefined) {
    endX = muzzle.x + dirX * obstacleT;
    endY = muzzle.y + dirY * obstacleT;
  }
  if (hitT) {
    endX = hitT.x;
    endY = hitT.y;
    const victim = state.players.get(hitT.id);
    if (victim) {
      damagePlayerFromTank(victim, hitT.id, tankId, godMode, regen, lastHitBy, lastHitWeapon);
    }
  }
  return {
    sessionId: tankId,
    x: muzzle.x,
    y: muzzle.y,
    aim,
    endX,
    endY,
    weapon: "tank",
  };
}

function firstPlayerHit(
  state: GameState,
  originX: number,
  originY: number,
  dirX: number,
  dirY: number,
  range: number,
  godMode: Set<string>,
): { id: string; x: number; y: number } | undefined {
  let closest: { id: string; x: number; y: number; t: number } | undefined;
  const obstacleT = firstMapObstacleHit(originX, originY, dirX, dirY, range);
  let closestT = obstacleT ?? range + 1;
  for (const [id, player] of state.players) {
    if (godMode.has(id) || !playerCanAct(player)) {
      continue;
    }
    const t = rayHitsCapsule(originX, originY, dirX, dirY, range, {
      x: player.x,
      y: player.y,
      radius: PLAYER_HIT_RADIUS,
      halfLen: 0,
    });
    if (t === undefined || t >= closestT) {
      continue;
    }
    closestT = t;
    closest = { id, x: originX + dirX * t, y: originY + dirY * t, t };
  }
  return closest;
}

function damagePlayerFromTank(
  target: Player,
  targetId: string,
  tankId: string,
  godMode: Set<string>,
  regen: RegenContext,
  lastHitBy: Map<string, string>,
  lastHitWeapon: Map<string, string>,
): void {
  if (godMode.has(targetId) || !playerCanAct(target)) {
    return;
  }
  let remaining = TANKS.DAMAGE;
  const shield = Math.max(0, target.shield ?? 0);
  if (shield > 0) {
    const absorbed = Math.min(shield, remaining);
    target.shield = shield - absorbed;
    remaining -= absorbed;
  }
  if (remaining > 0) {
    target.hp = Math.max(0, target.hp - remaining);
  }
  lastHitBy.set(targetId, tankId);
  lastHitWeapon.set(targetId, "tank");
  markPlayerDamaged(regen, targetId);
}

function tankMuzzle(tank: Tank): { x: number; y: number } {
  const reach = TANKS.DISPLAY_HEIGHT * 0.48;
  return {
    x: tank.x + Math.cos(tank.aim) * reach,
    y: tank.y + Math.sin(tank.aim) * reach,
  };
}

function destroyTank(state: GameState, hash: SpatialHash, ctx: TankContext, id: string): void {
  hash.remove(id);
  state.tanks.delete(id);
  ctx.cooldowns.delete(id);
  ctx.wanderUntil.delete(id);
  ctx.wanderX.delete(id);
  ctx.wanderY.delete(id);
}

function randomSpawnDelay(): number {
  return TANKS.SPAWN_MIN_MS + Math.random() * (TANKS.SPAWN_MAX_MS - TANKS.SPAWN_MIN_MS);
}
