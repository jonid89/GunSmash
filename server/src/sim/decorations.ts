import { GAME_CONFIG } from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import { Decoration } from "../state/Decoration.js";

export function scatterDecorations(state: GameState): void {
  const count = GAME_CONFIG.DECORATIONS.GRASS_COUNT;
  const visualId = GAME_CONFIG.DECORATIONS.GRASS_VISUAL_ID;
  for (let i = 0; i < count; i += 1) {
    const id = `deco_${i}`;
    const deco = new Decoration();
    deco.id = id;
    deco.visualId = visualId;
    deco.x = GAME_CONFIG.WORLD.MAP.minX + Math.random() * GAME_CONFIG.WORLD.MAP.width;
    deco.y = GAME_CONFIG.WORLD.MAP.minY + Math.random() * GAME_CONFIG.WORLD.MAP.height;
    state.decorations.set(id, deco);
  }
}
