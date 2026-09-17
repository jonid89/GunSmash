import { PLAYER_MAX_HP, PLAYER_REGEN_PER_SECOND, TICK_RATE } from "@zombs/shared";
import type { GameState } from "../state/GameState.js";

const DT = 1 / TICK_RATE;

export type RegenContext = {
  accumulator: number;
};

export function applyHealthRegen(state: GameState, regen: RegenContext): void {
  regen.accumulator += DT;
  if (regen.accumulator < 1) {
    return;
  }
  regen.accumulator -= 1;

  for (const player of state.players.values()) {
    if (player.hp <= 0 || player.hp >= PLAYER_MAX_HP) {
      continue;
    }
    player.hp = Math.min(PLAYER_MAX_HP, player.hp + PLAYER_REGEN_PER_SECOND);
  }
}
