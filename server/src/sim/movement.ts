import { MAP_BOUNDS, PLAYER_RADIUS, PLAYER_SPEED, TICK_RATE } from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import type { StoredInput } from "../types/inputBuffer.js";
import { separateFromBuildings } from "./collision.js";

const DT = 1 / TICK_RATE;

export function applyMovement(
  state: GameState,
  inputs: Map<string, StoredInput>,
  fastMove: Set<string>,
): void {
  for (const [sessionId, player] of state.players) {
    const input = inputs.get(sessionId);
    if (input) {
      player.lastProcessedSeq = input.seq;
      player.aim = input.aim;
      const speed = fastMove.has(sessionId) ? 800 : PLAYER_SPEED;
      player.x += input.moveX * speed * DT;
      player.y += input.moveY * speed * DT;
    }
    const separated = separateFromBuildings(
      state,
      player.x,
      player.y,
      PLAYER_RADIUS,
    );
    player.x = clamp(separated.x, MAP_BOUNDS.minX, MAP_BOUNDS.maxX);
    player.y = clamp(separated.y, MAP_BOUNDS.minY, MAP_BOUNDS.maxY);
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
