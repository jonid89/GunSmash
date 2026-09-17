import {
  DAY_DURATION,
  MAP_BOUNDS,
  NIGHT_DURATION,
  PHASE_DAY,
  PHASE_NIGHT,
  TICK_RATE,
  ZombieType,
  pickZombieType,
  zombieStats,
} from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import { Zombie } from "../state/Zombie.js";

const DT = 1 / TICK_RATE;

export type SpawnContext = {
  nextZombieId: number;
  spawnCooldown: number;
};

export function advanceWavePhase(state: GameState): void {
  state.phaseTimeRemaining = Math.max(0, state.phaseTimeRemaining - DT * 1000);
  if (state.phaseTimeRemaining > 0) {
    return;
  }

  if (state.wavePhase === PHASE_DAY) {
    state.wavePhase = PHASE_NIGHT;
    state.phaseTimeRemaining = NIGHT_DURATION;
    return;
  }

  state.wavePhase = PHASE_DAY;
  state.waveIndex += 1;
  state.phaseTimeRemaining = DAY_DURATION;
}

export function spawnZombies(state: GameState, ctx: SpawnContext): void {
  ctx.spawnCooldown = Math.max(0, ctx.spawnCooldown - DT);
  if (state.wavePhase !== PHASE_NIGHT) {
    return;
  }

  const cap = 3 + state.waveIndex * 2;
  if (state.zombies.size >= cap) {
    return;
  }
  if (ctx.spawnCooldown > 0) {
    return;
  }

  spawnZombieAt(
    state,
    ctx,
    randomInRange(MAP_BOUNDS.minX, MAP_BOUNDS.maxX),
    randomInRange(MAP_BOUNDS.minY, MAP_BOUNDS.maxY),
    pickZombieType(state.waveIndex),
  );
  ctx.spawnCooldown = 1 + Math.random();
}

export function spawnZombieAt(
  state: GameState,
  ctx: SpawnContext,
  x: number,
  y: number,
  type: number = ZombieType.NORMAL,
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
}

function randomInRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}
