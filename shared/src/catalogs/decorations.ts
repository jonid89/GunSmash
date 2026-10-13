import { GAME_CONFIG } from "../GameConfig.js";
import { mulberry32 } from "../math/rng.js";

export type GrassPatch = {
  id: string;
  x: number;
  y: number;
  visualId: string;
};

/** Cosmetic grass. Clients and tools use `GameState.mapSeed` so every player sees the same layout. */
export function listGrassPatches(seed: number): GrassPatch[] {
  const rand = mulberry32(seed);
  const count = GAME_CONFIG.DECORATIONS.GRASS_COUNT;
  const visualId = GAME_CONFIG.DECORATIONS.GRASS_VISUAL_ID;
  const { minX, minY, width, height } = GAME_CONFIG.WORLD.MAP;
  const patches: GrassPatch[] = [];
  for (let i = 0; i < count; i += 1) {
    patches.push({
      id: `deco_${i}`,
      x: minX + rand() * width,
      y: minY + rand() * height,
      visualId,
    });
  }
  return patches;
}
