import { GAME_CONFIG } from "../GameConfig.js";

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
  damage: number;
  cooldown: number;
  range: number;
};

export function isBuildingType(value: string): value is BuildingType {
  return (
    value === BuildingType.STASH ||
    value === BuildingType.WALL ||
    value === BuildingType.TOWER
  );
}

export function buildingDef(type: BuildingType) {
  return GAME_CONFIG.BUILDINGS[type];
}

export function buildingLevelStats(type: string, level = 1): BuildingLevelStats {
  const fallback = { wood: 0, stone: 0, maxHp: 100, damage: 0, cooldown: 0, range: 0 };
  if (!isBuildingType(type)) {
    return fallback;
  }
  const levels = GAME_CONFIG.BUILDINGS[type].levels as Record<number, BuildingLevelStats>;
  return levels[level] ?? levels[1] ?? fallback;
}

export type TowerCombatStats = {
  damage: number;
  cooldown: number;
  range: number;
};

export function towerCombatStats(level = 1): TowerCombatStats {
  const stats = buildingLevelStats(BuildingType.TOWER, level);
  return { damage: stats.damage, cooldown: stats.cooldown, range: stats.range };
}
