import { GAME_CONFIG, type SwordSwingEvent } from "@nomadfort/shared";
import type { GameState } from "../state/GameState.js";
import type { StoredInput } from "../types/inputBuffer.js";

const potion = GAME_CONFIG.ITEMS.potion;
const DT = 1 / GAME_CONFIG.WORLD.TICK_RATE;
const COOLDOWN_SEC = potion.cooldown / 1000;

export function applyPotions(
  state: GameState,
  inputs: Map<string, StoredInput>,
  cooldowns: Map<string, number>,
): SwordSwingEvent[] {
  for (const sessionId of cooldowns.keys()) {
    const remaining = cooldowns.get(sessionId) ?? 0;
    cooldowns.set(sessionId, Math.max(0, remaining - DT));
  }

  const swings: SwordSwingEvent[] = [];
  for (const [sessionId, player] of state.players) {
    const input = inputs.get(sessionId);
    if (!input?.isUsingPotion || input.isShooting || input.isMelee || input.isHarvesting) {
      continue;
    }
    if ((cooldowns.get(sessionId) ?? 0) > 0) {
      continue;
    }
    if (player.isDead || player.hp <= 0 || player.potions <= 0) {
      continue;
    }
    const maxHp = player.maxHp || GAME_CONFIG.PLAYER.MAX_HP;
    if (player.hp >= maxHp) {
      continue;
    }
    player.potions -= 1;
    player.hp = Math.min(maxHp, player.hp + potion.heal);
    cooldowns.set(sessionId, COOLDOWN_SEC);
    swings.push({
      sessionId,
      x: player.x,
      y: player.y,
      aim: player.aim,
      weapon: "potion",
    });
  }
  return swings;
}
