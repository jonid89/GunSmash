export const WORLD = {
  TICK_RATE: 20,
  TICK_MS: 50,
  MAX_PLAYERS: 16,
  /** Seconds a dropped client may `reconnect()` before the player is removed. */
  RECONNECT_SECONDS: 180,
  GRID_SIZE: 48,
  /** Build-mode overlay. Slightly darker than client grass (0x568440). */
  GRID_COLOR: 0x4a7338,
  MAP: {
    minX: 0,
    minY: 0,
    maxX: 4000,
    maxY: 4000,
    width: 4000,
    height: 4000,
  },
} as const;

/** Client camera only. 1 = 1 world pixel on screen. Raise to zoom in. */
export const VIEW = {
  ZOOM: 2.3,
} as const;

export const RESOURCES = {
  TREE_COUNT: 50,
  ROCK_COUNT: 40,
  TREE_RADIUS: 18,
  ROCK_SIZE: 35,
} as const;

export const DECORATIONS = {
  GRASS_COUNT: 140,
  GRASS_SIZE: 14,
  GRASS_VISUAL_ID: "grass_deco",
} as const;
