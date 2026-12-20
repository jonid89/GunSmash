export const WORLD = {
  TICK_RATE: 20,
  TICK_MS: 50,
  MAX_PLAYERS: 16,
  /** Seconds a dropped client may `reconnect()` before the player is removed. */
  RECONNECT_SECONDS: 180,
  GRID_SIZE: 48,
  /** Build-mode overlay. Slightly darker than the space floor. */
  GRID_COLOR: 0x16325c,
  MAP: {
    minX: 0,
    minY: 0,
    maxX: 1600,
    maxY: 1600,
    width: 1600,
    height: 1600,
  },
} as const;

/** Client camera only. 1 = 1 world pixel on screen. Raise to zoom in. */
export const VIEW = {
  ZOOM: 2.3,
  /** Wider view on phones so more of the map fits. */
  mobileZoom: 1.25,
} as const;

export const RESOURCES = {
  TREE_COUNT: 0,
  ROCK_COUNT: 0,
  TREE_SIZE: 35,
  ROCK_SIZE: 35,
} as const;

export const DECORATIONS = {
  STAR_COUNT: 240,
  STAR_MIN_RADIUS: 0.6,
  STAR_MAX_RADIUS: 1.7,
} as const;
