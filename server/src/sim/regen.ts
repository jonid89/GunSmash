import { GAME_CONFIG } from "@zombs/shared";
import type { GameState } from "../state/GameState.js";

const DT = 1 / GAME_CONFIG.WORLD.TICK_RATE;
const REGEN_DELAY_SEC = GAME_CONFIG.PLAYER.REGEN_DELAY_MS / 1000;

export type RegenContext = {
  accumulator: number;
  lastHitRemaining: Map<string, number>;
};

export function markPlayerDamaged(regen: RegenContext, sessionId: string): void {
  regen.lastHitRemaining.set(sessionId, REGEN_DELAY_SEC);
}

export function applyHealthRegen(state: GameState, regen: RegenContext): void {
  for (const sessionId of regen.lastHitRemaining.keys()) {
    if (!state.players.has(sessionId)) {
      regen.lastHitRemaining.delete(sessionId);
      continue;
    }
    const remaining = regen.lastHitRemaining.get(sessionId) ?? 0;
    regen.lastHitRemaining.set(sessionId, Math.max(0, remaining - DT));
  }

  regen.accumulator += DT;
  if (regen.accumulator < 1) {
    return;
  }
  regen.accumulator -= 1;

  for (const [sessionId, player] of state.players) {
    if (player.hp <= 0 || player.hp >= GAME_CONFIG.PLAYER.MAX_HP) {
      continue;
    }
    if ((regen.lastHitRemaining.get(sessionId) ?? 0) > 0) {
      continue;
    }
    player.hp = Math.min(GAME_CONFIG.PLAYER.MAX_HP, player.hp + GAME_CONFIG.PLAYER.REGEN_PER_SECOND);
  }
}
