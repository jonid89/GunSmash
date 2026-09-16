export const BuildingType = {
  STASH: "stash",
  WALL: "wall",
} as const;

export type BuildingType = (typeof BuildingType)[keyof typeof BuildingType];

export type BuildingStats = {
  wood: number;
  stone: number;
  maxHp: number;
  maxPerPlayer: number;
};

export const BUILDING_CATALOG: Record<BuildingType, BuildingStats> = {
  [BuildingType.STASH]: {
    wood: 0,
    stone: 0,
    maxHp: 500,
    maxPerPlayer: 1,
  },
  [BuildingType.WALL]: {
    wood: 10,
    stone: 0,
    maxHp: 100,
    maxPerPlayer: Number.POSITIVE_INFINITY,
  },
};

export function isBuildingType(value: string): value is BuildingType {
  return value === BuildingType.STASH || value === BuildingType.WALL;
}
