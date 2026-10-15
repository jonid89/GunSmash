import { GAME_CONFIG } from "../GameConfig.js";

export const BuildingType = {
  CASTLE: "castle",
  WALL: "wall",
  ARROW_TOWER: "arrowTower",
  MAGE_TOWER: "mageTower",
  CANNON_TOWER: "cannonTower",
  DOOR: "door",
} as const;

export type BuildingType = (typeof BuildingType)[keyof typeof BuildingType];

export type BuildingLevelStats = {
  wood: number;
  stone: number;
  gold: number;
  maxHp: number;
  damage: number;
  cooldown: number;
  range: number;
  visualId: string;
  aoeRadius?: number;
};

const FALLBACK_LEVEL: BuildingLevelStats = {
  wood: 0,
  stone: 0,
  gold: 0,
  maxHp: 100,
  damage: 0,
  cooldown: 0,
  range: 0,
  visualId: "wall00",
};

const BUILDING_META_KEYS = new Set(["SELL_REFUND", "MAX_LEVEL"]);

export function isBuildingType(value: string): value is BuildingType {
  return !BUILDING_META_KEYS.has(value) && Object.hasOwn(GAME_CONFIG.BUILDINGS, value);
}

export function isCombatTower(type: string): boolean {
  return (
    type === BuildingType.ARROW_TOWER ||
    type === BuildingType.MAGE_TOWER ||
    type === BuildingType.CANNON_TOWER
  );
}

export function buildingDef(type: BuildingType) {
  return GAME_CONFIG.BUILDINGS[type];
}

export function buildingLimit(type: BuildingType): number {
  return GAME_CONFIG.BUILDINGS[type].limit;
}

export function buildingDisplayName(type: string): string {
  if (!isBuildingType(type)) {
    return type;
  }
  return GAME_CONFIG.BUILDINGS[type].displayName;
}

export function buildingWalkableForPlayers(type: string): boolean {
  if (!isBuildingType(type)) {
    return false;
  }
  const def = GAME_CONFIG.BUILDINGS[type];
  return "walkable" in def && def.walkable === true;
}

export function buildingLevelAt(type: string, level: number): BuildingLevelStats | undefined {
  if (!isBuildingType(type)) {
    return undefined;
  }
  const levels = GAME_CONFIG.BUILDINGS[type].levels as Record<number, BuildingLevelStats>;
  return levels[level];
}

export function buildingLevelStats(type: string, level = 1): BuildingLevelStats {
  return buildingLevelAt(type, level) ?? buildingLevelAt(type, 1) ?? FALLBACK_LEVEL;
}

export function buildingMaxLevel(type?: string): number {
  if (type && isBuildingType(type)) {
    return Object.keys(GAME_CONFIG.BUILDINGS[type].levels).length;
  }
  return GAME_CONFIG.BUILDINGS.MAX_LEVEL;
}

export function castleGoldPerSecond(level = 1): number {
  return GAME_CONFIG.BUILDINGS.castle.goldPerSecond * Math.max(1, level);
}

export function castleBuildRadius(): number {
  return GAME_CONFIG.BUILDINGS.castle.buildRadius;
}

export function isInsideCastleBuildArea(
  x: number,
  y: number,
  castleX: number,
  castleY: number,
): boolean {
  const radius = castleBuildRadius();
  const dx = x - castleX;
  const dy = y - castleY;
  return dx * dx + dy * dy <= radius * radius;
}

export function nextBuildingLevel(
  type: string,
  currentLevel: number,
): { level: number; stats: BuildingLevelStats } | undefined {
  const level = currentLevel + 1;
  const stats = buildingLevelAt(type, level);
  if (!stats) {
    return undefined;
  }
  return { level, stats };
}

export function buildingVisualId(type: string, level = 1): string {
  return buildingLevelStats(type, level).visualId;
}

export type TowerCombatStats = {
  damage: number;
  cooldown: number;
  range: number;
  aoeRadius?: number;
};

export function towerCombatStats(type: string, level = 1): TowerCombatStats {
  const stats = buildingLevelStats(type, level);
  return {
    damage: stats.damage,
    cooldown: stats.cooldown,
    range: stats.range,
    ...(stats.aoeRadius !== undefined ? { aoeRadius: stats.aoeRadius } : {}),
  };
}
