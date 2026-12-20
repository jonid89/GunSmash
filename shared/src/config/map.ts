export type MapAsteroidSprite = "asteroid1" | "asteroid2" | "asteroid3";

export type MapNormBox = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

/** Walkable Earth art. Drawn above the floor and stars, below everything else. */
export const MAP_EARTH = {
  x: 8,
  y: 268,
  size: 530,
} as const;

/** C-shaped station. Sprite opening faces right; rotation turns that opening downward. */
export const MAP_STATION = {
  x: 372,
  y: 142,
  size: 292,
  rotation: Math.PI / 2,
  boxes: [
    { minX: 0.25, minY: 0.083, maxX: 0.292, maxY: 0.125 },
    { minX: 0.375, minY: 0.083, maxX: 0.417, maxY: 0.292 },
    { minX: 0.458, minY: 0.083, maxX: 0.542, maxY: 0.333 },
    { minX: 0.583, minY: 0.083, maxX: 0.667, maxY: 0.292 },
    { minX: 0.208, minY: 0.125, maxX: 0.25, maxY: 0.167 },
    { minX: 0.292, minY: 0.125, maxX: 0.375, maxY: 0.375 },
    { minX: 0.417, minY: 0.125, maxX: 0.458, maxY: 0.25 },
    { minX: 0.542, minY: 0.125, maxX: 0.583, maxY: 0.25 },
    { minX: 0.667, minY: 0.125, maxX: 0.75, maxY: 0.375 },
    { minX: 0.167, minY: 0.167, maxX: 0.208, maxY: 0.208 },
    { minX: 0.25, minY: 0.167, maxX: 0.292, maxY: 0.417 },
    { minX: 0.75, minY: 0.167, maxX: 0.792, maxY: 0.375 },
    { minX: 0.125, minY: 0.208, maxX: 0.167, maxY: 0.25 },
    { minX: 0.208, minY: 0.208, maxX: 0.25, maxY: 0.792 },
    { minX: 0.792, minY: 0.208, maxX: 0.833, maxY: 0.375 },
    { minX: 0.167, minY: 0.25, maxX: 0.208, maxY: 0.75 },
    { minX: 0.125, minY: 0.292, maxX: 0.167, maxY: 0.708 },
    { minX: 0.083, minY: 0.333, maxX: 0.125, maxY: 0.417 },
    { minX: 0.375, minY: 0.333, maxX: 0.417, maxY: 0.375 },
    { minX: 0.333, minY: 0.375, maxX: 0.375, maxY: 0.417 },
    { minX: 0.083, minY: 0.458, maxX: 0.125, maxY: 0.542 },
    { minX: 0.25, minY: 0.458, maxX: 0.333, maxY: 0.542 },
    { minX: 0.25, minY: 0.583, maxX: 0.292, maxY: 0.833 },
    { minX: 0.083, minY: 0.625, maxX: 0.125, maxY: 0.667 },
    { minX: 0.292, minY: 0.625, maxX: 0.417, maxY: 0.667 },
    { minX: 0.292, minY: 0.667, maxX: 0.375, maxY: 0.833 },
    { minX: 0.458, minY: 0.667, maxX: 0.542, maxY: 0.917 },
    { minX: 0.667, minY: 0.667, maxX: 0.833, maxY: 0.792 },
    { minX: 0.375, minY: 0.708, maxX: 0.417, maxY: 0.875 },
    { minX: 0.583, minY: 0.708, maxX: 0.667, maxY: 0.917 },
    { minX: 0.125, minY: 0.75, maxX: 0.167, maxY: 0.792 },
    { minX: 0.417, minY: 0.75, maxX: 0.458, maxY: 0.875 },
    { minX: 0.542, minY: 0.75, maxX: 0.583, maxY: 0.875 },
    { minX: 0.167, minY: 0.792, maxX: 0.208, maxY: 0.833 },
    { minX: 0.667, minY: 0.792, maxX: 0.792, maxY: 0.833 },
    { minX: 0.208, minY: 0.833, maxX: 0.25, maxY: 0.875 },
    { minX: 0.333, minY: 0.833, maxX: 0.375, maxY: 0.875 },
    { minX: 0.708, minY: 0.833, maxX: 0.75, maxY: 0.875 },
    { minX: 0.25, minY: 0.875, maxX: 0.292, maxY: 0.917 },
  ] as const satisfies readonly MapNormBox[],
} as const;

export const MAP_SHIP = {
  x: 308,
  y: 552,
  width: 530,
  height: 398,
  boxes: [
    { minX: 0.375, minY: 0.111, maxX: 0.417, maxY: 0.889 },
    { minX: 0.25, minY: 0.167, maxX: 0.375, maxY: 0.833 },
    { minX: 0.417, minY: 0.167, maxX: 0.5, maxY: 0.833 },
    { minX: 0.083, minY: 0.222, maxX: 0.25, maxY: 0.778 },
    { minX: 0.5, minY: 0.222, maxX: 0.542, maxY: 0.778 },
    { minX: 0.542, minY: 0.278, maxX: 0.625, maxY: 0.722 },
    { minX: 0.042, minY: 0.333, maxX: 0.083, maxY: 0.389 },
    { minX: 0.625, minY: 0.333, maxX: 0.833, maxY: 0.667 },
    { minX: 0.833, minY: 0.389, maxX: 0.917, maxY: 0.611 },
    { minX: 0.042, minY: 0.611, maxX: 0.083, maxY: 0.667 },
  ] as const satisfies readonly MapNormBox[],
} as const;

export const MAP_ASTEROIDS = [
  { sprite: "asteroid1", x: 575, y: 214, size: 50, rotation: 0.25 },
  { sprite: "asteroid2", x: 624, y: 198, size: 40, rotation: -0.45 },
  { sprite: "asteroid3", x: 608, y: 248, size: 32, rotation: 0.9 },
  { sprite: "asteroid2", x: 552, y: 252, size: 36, rotation: 1.2 },
  { sprite: "asteroid1", x: 588, y: 286, size: 44, rotation: -0.7 },
  { sprite: "asteroid3", x: 638, y: 228, size: 28, rotation: 0.35 },
  { sprite: "asteroid2", x: 548, y: 304, size: 38, rotation: 0.55 },
  { sprite: "asteroid1", x: 612, y: 318, size: 46, rotation: 1.35 },
  { sprite: "asteroid3", x: 562, y: 338, size: 30, rotation: -0.15 },
  { sprite: "asteroid2", x: 642, y: 300, size: 34, rotation: 0.8 },
] as const satisfies readonly {
  sprite: MapAsteroidSprite;
  x: number;
  y: number;
  size: number;
  rotation: number;
}[];

/** Collision radius as a fraction of the drawn asteroid size. */
export const MAP_ASTEROID_RADIUS = 0.46;
