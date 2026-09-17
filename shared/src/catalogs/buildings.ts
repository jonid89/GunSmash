import { TOWER_COOLDOWN, TOWER_DAMAGE, TOWER_RANGE } from "../constants.js";

export const BuildingType = {
  STASH: "stash",
  WALL: "wall",
  TOWER: "tower",
} as const;

export type BuildingType = (typeof BuildingType)[keyof typeof BuildingType];

export type BuildingLevelStats = {
  wood: number;
  stone: number;
  maxHp: number;
};

export type BuildingStats = BuildingLevelStats & {
  maxPerPlayer: number;
  levels: Record<number, BuildingLevelStats>;
};

export const BUILDING_CATALOG: Record<BuildingType, BuildingStats> = {
  [BuildingType.STASH]: {
    wood: 0,
    stone: 0,
    maxHp: 500,
    maxPerPlayer: 1,
    levels: {
      1: { wood: 0, stone: 0, maxHp: 500 },
    },
  },
  [BuildingType.WALL]: {
    wood: 10,
    stone: 0,
    maxHp: 100,
    maxPerPlayer: Number.POSITIVE_INFINITY,
    levels: {
      1: { wood: 10, stone: 0, maxHp: 100 },
      2: { wood: 0, stone: 20, maxHp: 300 },
    },
  },
  [BuildingType.TOWER]: {
    wood: 20,
    stone: 10,
    maxHp: 150,
    maxPerPlayer: Number.POSITIVE_INFINITY,
    levels: {
      1: { wood: 20, stone: 10, maxHp: 150 },
      2: { wood: 10, stone: 25, maxHp: 200 },
    },
  },
};

export function isBuildingType(value: string): value is BuildingType {
  return (
    value === BuildingType.STASH ||
    value === BuildingType.WALL ||
    value === BuildingType.TOWER
  );
}

export function buildingLevelStats(
  type: string,
  level = 1,
): BuildingLevelStats {
  if (!isBuildingType(type)) {
    return { wood: 0, stone: 0, maxHp: 100 };
  }
  const catalog = BUILDING_CATALOG[type];
  return catalog.levels[level] ?? catalog.levels[1] ?? catalog;
}

export type TowerCombatStats = {
  damage: number;
  cooldown: number;
  range: number;
};

export function towerCombatStats(level = 1): TowerCombatStats {
  if (level >= 2) {
    return { damage: 20, cooldown: 300, range: 200 };
  }
  return { damage: TOWER_DAMAGE, cooldown: TOWER_COOLDOWN, range: TOWER_RANGE };
}
