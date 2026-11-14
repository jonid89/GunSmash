import { BuildingType, GAME_CONFIG, castleGoldPerSecond } from "@nomadfort/shared";
import type { GameState } from "../state/GameState.js";

const DT = 1 / GAME_CONFIG.WORLD.TICK_RATE;

export type GoldContext = {
  accumulator: number;
  connectedIds: Set<string>;
};

export function applyGoldIncome(state: GameState, gold: GoldContext): void {
  gold.accumulator += DT;
  if (gold.accumulator < 1) {
    return;
  }
  gold.accumulator -= 1;

  for (const building of state.buildings.values()) {
    if (building.type !== BuildingType.CASTLE) {
      continue;
    }
    const partyId = building.partyId || building.ownerId;
    const amount = castleGoldPerSecond(building.level ?? 1);
    for (const [sessionId, player] of state.players) {
      if ((player.partyId || sessionId) !== partyId) {
        continue;
      }
      if (!gold.connectedIds.has(sessionId)) {
        continue;
      }
      const current = Number.isFinite(player.gold) ? player.gold : 0;
      player.gold = Math.min(0xffffffff, current + amount);
    }
  }
}
