import {
  GAME_CONFIG,
  defaultZombieType,
  isBossWave,
  pickZombieType,
  planBossSpawns,
  zombieQueryExtent,
  zombieStats,
} from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import type { Party } from "../state/Party.js";
import { Zombie } from "../state/Zombie.js";
import { findPartyStash } from "./buildings.js";
import { syncMaxWaveReached } from "./quests.js";
import type { SpatialHash } from "./spatialHash.js";

const DT = 1 / GAME_CONFIG.WORLD.TICK_RATE;
const WAVES = GAME_CONFIG.WAVES;
const SPAWN_ATTEMPTS = 24;

export type SpawnContext = {
  nextZombieId: number;
  cooldownByParty: Map<string, number>;
  bossesForWaveByParty: Map<string, number>;
};

export function advanceWavePhase(state: GameState): void {
  const now = Date.now();
  for (const party of state.parties.values()) {
    if (now < party.phaseEndTime) {
      continue;
    }
    if (party.wavePhase === WAVES.PHASE_DAY) {
      beginWavePhase(party, WAVES.PHASE_NIGHT);
      continue;
    }
    party.waveIndex = Math.min(65535, (party.waveIndex || 1) + 1);
    beginWavePhase(party, WAVES.PHASE_DAY);
    syncMaxWaveReached(state, party);
  }
}

export function beginWavePhase(party: Party, phase: number): void {
  party.wavePhase = phase;
  const duration =
    phase === WAVES.PHASE_NIGHT ? WAVES.NIGHT_DURATION_MS : WAVES.DAY_DURATION_MS;
  party.phaseEndTime = Date.now() + duration;
}

export function spawnZombies(state: GameState, ctx: SpawnContext, hash: SpatialHash): void {
  for (const [partyId, remaining] of ctx.cooldownByParty) {
    ctx.cooldownByParty.set(partyId, Math.max(0, remaining - DT));
  }
  if (state.parties.size === 0) {
    return;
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
  if (party.wavePhase !== WAVES.PHASE_NIGHT) {
    return;
  }
  const stash = findPartyStash(state, party.id);
  if (!stash) {
    return;
  }
  const waveIndex = party.waveIndex || 1;
  if (isBossWave(waveIndex) && (ctx.bossesForWaveByParty.get(party.id) ?? 0) !== waveIndex) {
    spawnBosses(state, ctx, hash, party.id, stash.x, stash.y, waveIndex);
    ctx.bossesForWaveByParty.set(party.id, waveIndex);
  }

  const cap = WAVES.SPAWN_CAP_BASE + waveIndex * WAVES.SPAWN_CAP_PER_WAVE;
  if (living >= cap) {
    return;
  }
  if ((ctx.cooldownByParty.get(party.id) ?? 0) > 0) {
    return;
  }
  const point = spawnPointAroundCastle(stash.x, stash.y);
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
