import {
  GAME_CONFIG,
  defaultZombieType,
  pickZombieType,
  zombieStats,
} from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import { Zombie } from "../state/Zombie.js";
import type { SpatialHash } from "./spatialHash.js";

const DT = 1 / GAME_CONFIG.WORLD.TICK_RATE;
const WAVES = GAME_CONFIG.WAVES;

export type SpawnContext = {
  nextZombieId: number;
  spawnCooldown: number;
};

export function advanceWavePhase(state: GameState): void {
  state.phaseTimeRemaining = Math.max(0, state.phaseTimeRemaining - DT * 1000);
  if (state.phaseTimeRemaining > 0) {
    return;
  }

  if (state.wavePhase === WAVES.PHASE_DAY) {
    state.wavePhase = WAVES.PHASE_NIGHT;
    state.phaseTimeRemaining = WAVES.NIGHT_DURATION_MS;
    return;
  }

  state.wavePhase = WAVES.PHASE_DAY;
  state.waveIndex += 1;
  state.phaseTimeRemaining = WAVES.DAY_DURATION_MS;
}

export function spawnZombies(state: GameState, ctx: SpawnContext, hash: SpatialHash): void {
  ctx.spawnCooldown = Math.max(0, ctx.spawnCooldown - DT);
  if (state.wavePhase !== WAVES.PHASE_NIGHT) {
    return;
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
  hash?.upsertZombie(id, x, y);
}

function randomInRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}
