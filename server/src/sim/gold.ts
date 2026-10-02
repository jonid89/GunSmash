import { BuildingType, GAME_CONFIG, stashGoldPerSecond } from "@zombs/shared";
import type { GameState } from "../state/GameState.js";

const DT = 1 / GAME_CONFIG.WORLD.TICK_RATE;

export type GoldContext = {
  accumulator: number;
};

export function applyGoldIncome(state: GameState, gold: GoldContext): void {
  gold.accumulator += DT;
  if (gold.accumulator < 1) {
    return;
  }
  gold.accumulator -= 1;

  for (const building of state.buildings.values()) {
    if (building.type !== BuildingType.STASH) {
      continue;
    }
    const owner = state.players.get(building.ownerId);
    if (!owner) {
      continue;
    }
    owner.gold += stashGoldPerSecond(building.level ?? 1);
  }
}
