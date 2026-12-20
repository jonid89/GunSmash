import { GAME_CONFIG } from "../GameConfig.js";
import { mulberry32 } from "../math/rng.js";

export type Star = {
  id: string;
  x: number;
  y: number;
  radius: number;
  alpha: number;
};

/** Cosmetic stars. Clients use `GameState.mapSeed` so every player sees the same layout. */
export function listStars(seed: number): Star[] {
  const rand = mulberry32(seed);
  const count = GAME_CONFIG.DECORATIONS.STAR_COUNT;
  const minRadius = GAME_CONFIG.DECORATIONS.STAR_MIN_RADIUS;
  const maxRadius = GAME_CONFIG.DECORATIONS.STAR_MAX_RADIUS;
  const { minX, minY, width, height } = GAME_CONFIG.WORLD.MAP;
  const stars: Star[] = [];
  for (let i = 0; i < count; i += 1) {
    stars.push({
      id: `star_${i}`,
      x: minX + rand() * width,
      y: minY + rand() * height,
      radius: minRadius + rand() * (maxRadius - minRadius),
      alpha: 0.4 + rand() * 0.6,
    });
  }
  return stars;
}
