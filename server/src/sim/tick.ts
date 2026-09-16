import type { ShotEvent } from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import type { StoredInput } from "../types/inputBuffer.js";
import { chaseNearestPlayer } from "./ai.js";
import { resolveHitscan } from "./combat.js";
import { applyMovement } from "./movement.js";
import { spawnZombies, type SpawnContext } from "./waves.js";

export function stepSimulation(
  state: GameState,
  inputs: Map<string, StoredInput>,
  spawn: SpawnContext,
  cooldowns: Map<string, number>,
): ShotEvent[] {
  applyMovement(state, inputs);
  spawnZombies(state, spawn);
  chaseNearestPlayer(state);
  const shots = resolveHitscan(state, inputs, cooldowns);
  state.tick += 1;
  return shots;
}
