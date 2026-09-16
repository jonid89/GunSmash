import type { GameState } from "../state/GameState.js";
import type { StoredInput } from "../types/inputBuffer.js";
import { chaseNearestPlayer } from "./ai.js";
import { applyMovement } from "./movement.js";
import { spawnZombies, type SpawnContext } from "./waves.js";

export function stepSimulation(
  state: GameState,
  inputs: Map<string, StoredInput>,
  spawn: SpawnContext,
): void {
  applyMovement(state, inputs);
  spawnZombies(state, spawn);
  chaseNearestPlayer(state);
  state.tick += 1;
}
