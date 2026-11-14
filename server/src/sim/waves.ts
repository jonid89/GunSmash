import {
  GAME_CONFIG,
  defaultZombieType,
  isBossWave,
  nightLivingCap,
  nightSpawnTotal,
  pickZombieType,
  planBossSpawns,
  zombieQueryExtent,
  zombieStats,
} from "@nomadfort/shared";
import type { GameState } from "../state/GameState.js";
import type { Party } from "../state/Party.js";
import { Zombie } from "../state/Zombie.js";
import { findPartyCastle } from "./buildings.js";
import { connectedPartySize } from "./partyQuests.js";
import { syncMaxWaveReached } from "./quests.js";
import type { SpatialHash } from "./spatialHash.js";

const DT = 1 / GAME_CONFIG.WORLD.TICK_RATE;
const WAVES = GAME_CONFIG.WAVES;
const SPAWN_ATTEMPTS = 24;

type SpawnSite = {
  x: number;
  y: number;
  left: number;
};

export type SpawnContext = {
  nextZombieId: number;
  cooldownByParty: Map<string, number>;
  bossesForWaveByParty: Map<string, number>;
  spawnedThisNightByParty: Map<string, number>;
  spawnSiteByParty: Map<string, SpawnSite>;
};

export function advanceWavePhase(state: GameState, spawn: SpawnContext): void {
  if (Date.now() < state.phaseEndTime) {
    return;
  }
  if (state.wavePhase === WAVES.PHASE_DAY) {
    beginWavePhase(state, WAVES.PHASE_NIGHT);
    spawn.spawnedThisNightByParty.clear();
    spawn.spawnSiteByParty.clear();
    return;
  }
  for (const party of state.parties.values()) {
    if (!findPartyCastle(state, party.id)) {
      continue;
    }
    party.waveIndex = Math.min(65535, (party.waveIndex || 1) + 1);
    spawn.bossesForWaveByParty.delete(party.id);
    syncMaxWaveReached(state, party);
  }
  beginWavePhase(state, WAVES.PHASE_DAY);
}

export function beginWavePhase(state: GameState, phase: number): void {
  state.wavePhase = phase;
  const duration =
    phase === WAVES.PHASE_NIGHT ? WAVES.NIGHT_DURATION_MS : WAVES.DAY_DURATION_MS;
  state.phaseEndTime = Date.now() + duration;
}

export function spawnZombies(state: GameState, ctx: SpawnContext, hash: SpatialHash): void {
  if (state.wavePhase !== WAVES.PHASE_NIGHT || state.parties.size === 0) {
    return;
  }
  const stopMs = WAVES.SPAWN_STOP_BEFORE_END_MS;
  if (stopMs > 0 && Date.now() >= state.phaseEndTime - stopMs) {
    return;
  }
  for (const [partyId, remaining] of ctx.cooldownByParty) {
    ctx.cooldownByParty.set(partyId, Math.max(0, remaining - DT));
  }

  const living = countZombiesByParty(state);
  for (const party of state.parties.values()) {
    spawnPartyZombies(state, party, ctx, hash, living.get(party.id) ?? 0);
  }
}

function spawnPartyZombies(
  state: GameState,
  party: Party,
  ctx: SpawnContext,
  hash: SpatialHash,
  living: number,
): void {
  const castle = findPartyCastle(state, party.id);
  if (!castle) {
    return;
  }
  const waveIndex = party.waveIndex || 1;
  if (isBossWave(waveIndex) && (ctx.bossesForWaveByParty.get(party.id) ?? 0) !== waveIndex) {
    spawnBosses(state, ctx, hash, party.id, castle.x, castle.y, waveIndex);
    ctx.bossesForWaveByParty.set(party.id, waveIndex);
  }

  const nightTotal = nightSpawnTotal(waveIndex, connectedPartySize(state, party.id));
  if ((ctx.spawnedThisNightByParty.get(party.id) ?? 0) >= nightTotal) {
    return;
  }
  if (living >= nightLivingCap(waveIndex)) {
    return;
  }
  if ((ctx.cooldownByParty.get(party.id) ?? 0) > 0) {
    return;
  }
  const point = takeSpawnSite(ctx, party.id, castle.x, castle.y);
  if (!point) {
    return;
  }
  spawnZombieAt(state, ctx, point.x, point.y, pickZombieType(waveIndex), hash, party.id);
  ctx.cooldownByParty.set(party.id, WAVES.SPAWN_COOLDOWN_MIN + Math.random() * WAVES.SPAWN_COOLDOWN_RANDOM);
}

function spawnBosses(
  state: GameState,
  ctx: SpawnContext,
  hash: SpatialHash,
  partyId: string,
  stashX: number,
  stashY: number,
  waveIndex: number,
): void {
  for (const type of planBossSpawns(waveIndex)) {
    const point = spawnPointAroundCastle(stashX, stashY);
    if (!point) {
      continue;
    }
    spawnZombieAt(state, ctx, point.x, point.y, type, hash, partyId);
  }
}

export function spawnZombieAt(
  state: GameState,
  ctx: SpawnContext,
  x: number,
  y: number,
  type: number = defaultZombieType(),
  hash?: SpatialHash,
  partyId = "",
): void {
  const stats = zombieStats(type);
  const id = `z_${ctx.nextZombieId}`;
  ctx.nextZombieId += 1;
  const zombie = new Zombie();
  zombie.id = id;
  zombie.x = x;
  zombie.y = y;
  zombie.type = type;
  zombie.hp = stats.maxHp;
  zombie.partyId = partyId;
  state.zombies.set(id, zombie);
  hash?.upsertZombie(id, x, y, zombieQueryExtent(type), partyId);
  if (partyId) {
    ctx.spawnedThisNightByParty.set(partyId, (ctx.spawnedThisNightByParty.get(partyId) ?? 0) + 1);
  }
}

function takeSpawnSite(
  ctx: SpawnContext,
  partyId: string,
  cx: number,
  cy: number,
): { x: number; y: number } | undefined {
  const site = ctx.spawnSiteByParty.get(partyId);
  if (site && site.left > 0) {
    site.left -= 1;
    if (site.left <= 0) {
      ctx.spawnSiteByParty.delete(partyId);
    }
    return site;
  }
  const point = spawnPointAroundCastle(cx, cy);
  if (!point) {
    return undefined;
  }
  const uses = Math.max(1, WAVES.SPAWN_SITE_USES);
  if (uses > 1) {
    ctx.spawnSiteByParty.set(partyId, { x: point.x, y: point.y, left: uses - 1 });
  }
  return point;
}

function spawnPointAroundCastle(cx: number, cy: number): { x: number; y: number } | undefined {
  const map = GAME_CONFIG.WORLD.MAP;
  const minR = WAVES.SPAWN_RADIUS_MIN;
  const maxR = WAVES.SPAWN_RADIUS_MAX;
  for (let i = 0; i < SPAWN_ATTEMPTS; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const radius = minR + Math.random() * (maxR - minR);
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    if (x >= map.minX && x <= map.maxX && y >= map.minY && y <= map.maxY) {
      return { x, y };
    }
  }
  return undefined;
}

function countZombiesByParty(state: GameState): Map<string, number> {
  const counts = new Map<string, number>();
  state.zombies.forEach((zombie) => {
    if (!zombie.partyId) {
      return;
    }
    counts.set(zombie.partyId, (counts.get(zombie.partyId) ?? 0) + 1);
  });
  return counts;
}
