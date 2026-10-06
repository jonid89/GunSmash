export const WORLD = {
  TICK_RATE: 20,
  TICK_MS: 50,
  MAX_PLAYERS: 16,
  GRID_SIZE: 40,
  /** Build-mode overlay. Slightly darker than client grass (0x568440). */
  GRID_COLOR: 0x4a7338,
  MAP: {
    minX: 0,
    minY: 0,
    maxX: 3000,
    maxY: 3000,
    width: 3000,
    height: 3000,
  },
} as const;

/** Client camera only. 1 = 1 world pixel on screen. Raise to zoom in. */
export const VIEW = {
  ZOOM: 2,
} as const;

export const RESOURCES = {
  TREE_COUNT: 20,
  ROCK_COUNT: 20,
  TREE_RADIUS: 20,
  ROCK_SIZE: 28,
} as const;

export const DECORATIONS = {
  GRASS_COUNT: 90,
  GRASS_SIZE: 28,
  GRASS_VISUAL_ID: "grass_deco",
} as const;
