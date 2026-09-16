import type { GameState } from "../state/GameState.js";
import type { StoredInput } from "../types/inputBuffer.js";
import { applyMovement } from "./movement.js";

export function stepSimulation(
  state: GameState,
  inputs: Map<string, StoredInput>,
): void {
  applyMovement(state, inputs);
  state.tick += 1;
}
