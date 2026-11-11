import { GAME_CONFIG } from "../GameConfig.js";

export const BuildingType = {
  CASTLE: "castle",
  WALL: "wall",
  ARROW_TOWER: "arrowTower",
  MAGE_TOWER: "mageTower",
  CANNON_TOWER: "cannonTower",
  DOOR: "door",
  TAR_PIT: "tarPit",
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
  visualId: "wallWood",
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

export function buildingWalkableForZombies(type: string): boolean {
  if (!isBuildingType(type)) {
    return false;
  }
  const def = GAME_CONFIG.BUILDINGS[type];
  return "zombieWalkable" in def && def.zombieWalkable === true;
}

/** 1 = no slow. Overlapping pits use the smallest scale (no stacking). */
export function buildingZombieSpeedScale(type: string): number {
  if (!isBuildingType(type)) {
    return 1;
  }
  const def = GAME_CONFIG.BUILDINGS[type];
  if ("zombieSpeedScale" in def && typeof def.zombieSpeedScale === "number") {
    return def.zombieSpeedScale;
  }
  return 1;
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
  const castle = GAME_CONFIG.BUILDINGS.castle;
  const capped = Math.min(Math.max(1, level), castle.goldPerSecondMaxLevel);
  return castle.goldPerSecond * capped;
}

export function castleBuildRadius(): number {
  return GAME_CONFIG.BUILDINGS.castle.buildRadius;
}

/** Grid cells wide. Castle is two cells side by side; everything else is one. */
export function buildingCellsWide(type: string): number {
  return type === BuildingType.CASTLE ? 2 : 1;
}

/** World-space center of the collision footprint. `x,y` is the left cell center. */
export function buildingFootprintCenter(type: string, x: number, y: number): { x: number; y: number } {
  const extra = (buildingCellsWide(type) - 1) * (GAME_CONFIG.WORLD.GRID_SIZE / 2);
  return { x: x + extra, y };
}

export function buildingAabb(type: string, x: number, y: number): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
} {
  const cell = GAME_CONFIG.WORLD.GRID_SIZE;
  const wide = buildingCellsWide(type);
  const center = buildingFootprintCenter(type, x, y);
  const halfW = (wide * cell) / 2;
  const halfH = cell / 2;
  return {
    minX: center.x - halfW,
    minY: center.y - halfH,
    maxX: center.x + halfW,
    maxY: center.y + halfH,
  };
}

export function buildingCells(type: string, originX: number, originY: number): { x: number; y: number }[] {
  const cell = GAME_CONFIG.WORLD.GRID_SIZE;
  const wide = buildingCellsWide(type);
  const cells: { x: number; y: number }[] = [];
  for (let i = 0; i < wide; i += 1) {
    cells.push({ x: originX + i * cell, y: originY });
  }
  return cells;
}

export function isInsideCastleBuildArea(
  x: number,
  y: number,
  castleX: number,
  castleY: number,
): boolean {
  const radius = castleBuildRadius();
  const origin = buildingFootprintCenter(BuildingType.CASTLE, castleX, castleY);
  const dx = x - origin.x;
  const dy = y - origin.y;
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
