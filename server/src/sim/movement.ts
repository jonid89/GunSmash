import { MAP_BOUNDS, PLAYER_SPEED, TICK_RATE } from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import type { StoredInput } from "../types/inputBuffer.js";

const DT = 1 / TICK_RATE;

export function applyMovement(
  state: GameState,
  inputs: Map<string, StoredInput>,
): void {
  for (const [sessionId, player] of state.players) {
    const input = inputs.get(sessionId);
    if (input) {
      player.lastProcessedSeq = input.seq;
      player.aim = input.aim;
      player.x += input.moveX * PLAYER_SPEED * DT;
      player.y += input.moveY * PLAYER_SPEED * DT;
    }
    player.x = clamp(player.x, MAP_BOUNDS.minX, MAP_BOUNDS.maxX);
    player.y = clamp(player.y, MAP_BOUNDS.minY, MAP_BOUNDS.maxY);
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
