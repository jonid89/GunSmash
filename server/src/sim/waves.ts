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
import { Zombie } from "../state/Zombie.js";
import type { SpatialHash } from "./spatialHash.js";
import { syncMaxWaveReached } from "./quests.js";

const DT = 1 / GAME_CONFIG.WORLD.TICK_RATE;
const WAVES = GAME_CONFIG.WAVES;

export type SpawnContext = {
  nextZombieId: number;
  spawnCooldown: number;
  bossesForWave: number;
};

export function advanceWavePhase(state: GameState): void {
  if (Date.now() < state.phaseEndTime) {
    return;
  }

  if (state.wavePhase === WAVES.PHASE_DAY) {
    beginWavePhase(state, WAVES.PHASE_NIGHT);
    return;
  }

  state.waveIndex += 1;
  beginWavePhase(state, WAVES.PHASE_DAY);
  syncMaxWaveReached(state);
}

export function beginWavePhase(state: GameState, phase: number): void {
  state.wavePhase = phase;
  const duration =
    phase === WAVES.PHASE_NIGHT ? WAVES.NIGHT_DURATION_MS : WAVES.DAY_DURATION_MS;
  state.phaseEndTime = Date.now() + duration;
}

export function spawnZombies(state: GameState, ctx: SpawnContext, hash: SpatialHash): void {
  ctx.spawnCooldown = Math.max(0, ctx.spawnCooldown - DT);
  if (state.wavePhase !== WAVES.PHASE_NIGHT) {
    return;
  }

  if (isBossWave(state.waveIndex) && ctx.bossesForWave !== state.waveIndex) {
    spawnBosses(state, ctx, hash);
    ctx.bossesForWave = state.waveIndex;
  }

  const cap = WAVES.SPAWN_CAP_BASE + state.waveIndex * WAVES.SPAWN_CAP_PER_WAVE;
  if (state.zombies.size >= cap) {
    return;
  }
  if (ctx.spawnCooldown > 0) {
    return;
  }

  spawnZombieAt(
    state,
    ctx,
    randomInRange(GAME_CONFIG.WORLD.MAP.minX, GAME_CONFIG.WORLD.MAP.maxX),
    randomInRange(GAME_CONFIG.WORLD.MAP.minY, GAME_CONFIG.WORLD.MAP.maxY),
    pickZombieType(state.waveIndex),
    hash,
  );
  ctx.spawnCooldown = WAVES.SPAWN_COOLDOWN_MIN + Math.random() * WAVES.SPAWN_COOLDOWN_RANDOM;
}

function spawnBosses(state: GameState, ctx: SpawnContext, hash: SpatialHash): void {
  for (const type of planBossSpawns(state.waveIndex)) {
    spawnZombieAt(
      state,
      ctx,
      randomInRange(GAME_CONFIG.WORLD.MAP.minX, GAME_CONFIG.WORLD.MAP.maxX),
      randomInRange(GAME_CONFIG.WORLD.MAP.minY, GAME_CONFIG.WORLD.MAP.maxY),
      type,
      hash,
    );
  }
}

export function spawnZombieAt(
  state: GameState,
  ctx: SpawnContext,
  x: number,
  y: number,
  type: number = defaultZombieType(),
  hash?: SpatialHash,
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
  state.zombies.set(id, zombie);
  hash?.upsertZombie(id, x, y, zombieQueryExtent(type));
}

function randomInRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}
