const BUILDING_MAX_LEVEL = 12;

type BuildingLevelRow = {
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

function buildingLevels(make: (level: number) => BuildingLevelRow): Record<number, BuildingLevelRow> {
  const levels: Record<number, BuildingLevelRow> = {};
  for (let level = 1; level <= BUILDING_MAX_LEVEL; level += 1) {
    levels[level] = make(level);
  }
  return levels;
}

function combatTowerLevels(kind: "arrow" | "mage" | "cannon"): Record<number, BuildingLevelRow> {
  const visualId = kind === "arrow" ? "arrowTower" : kind === "mage" ? "mageTower" : "cannonTower";
  return buildingLevels((level) => {
    if (kind === "arrow") {
      return {
        wood: 15 * level,
        stone: 15 * level,
        gold: (level > 1 ? 20 * (level - 2) : 0),
        maxHp: 120 + 60 * level,
        damage: 4 + 4 * level,
        cooldown: Math.max(200, 850 - 50 * level),
        range: 180 + (level > 2 ? 6 * (level - 2) : 0),
        visualId,
      };
    }
    if (kind === "mage") {
      return {
        wood: 20 + 10 * level,
        stone: 20 + 10 * level,
        gold: 30 + 25 * level,
        maxHp: 100 + 50 * level,
        damage: 14 + 8 * level,
        cooldown: Math.max(400, 1100 - 50 * level),
        range: 150 + (level > 2 ? 3 * (level - 2) : 0),
        visualId,
      };
    }
    const row: BuildingLevelRow = {
      wood: 20 + 5 * level,
      stone: 25 * level,
      gold: 10 + 15 * level,
      maxHp: 140 + 70 * level,
      damage: 12 + 6 * level,
      cooldown: Math.max(500, 1500 - 50 * level),
      range: 160 + Math.max(0, level - 2) * 4,
      visualId,
      aoeRadius: 65 + 1 * level,
    };
    return row;
  });
}

export const BUILDINGS = {
  SELL_REFUND: 0.5,
  MAX_LEVEL: 12,
  castle: {
    displayName: "Castle",
    limit: 1,
    goldPerSecond: 1,
    /** World-pixel radius other buildings must sit in. Does not grow with Castle level. */
    buildRadius: 360,
    levels: buildingLevels((level) => ({
      wood: level === 1 ? 0 : 20 * level,
      stone: level === 1 ? 0 : 20 * level,
      gold: level === 1 ? 0 : 30 * level,
      maxHp: 500 + 150 * level,
      damage: 0,
      cooldown: 0,
      range: 0,
      visualId: "stash00",
    })),
  },
  wall: {
    displayName: "Wall",
    limit: 50,
    levels: buildingLevels((level) => ({
      wood: level % 2 === 1 ? 10 * level : 0,
      stone: 5 * level,
      gold: 10 * level,
      maxHp: 150 + 120 * level,
      damage: 0,
      cooldown: 0,
      range: 0,
      visualId: level % 2 === 1 ? "wall00" : "wall01",
    })),
  },
  arrowTower: {
    displayName: "Arrow Tower",
    limit: 8,
    levels: combatTowerLevels("arrow"),
  },
  mageTower: {
    displayName: "Mage Tower",
    limit: 8,
    levels: combatTowerLevels("mage"),
  },
  cannonTower: {
    displayName: "Cannon Tower",
    limit: 8,
    levels: combatTowerLevels("cannon"),
  },
  door: {
    displayName: "Door",
    limit: 50,
    walkable: true,
    levels: buildingLevels((level) => ({
      wood: level === 1 ? 10 : 6 * level,
      stone: level === 1 ? 0 : 8 * level,
      gold: level === 1 ? 0 : 8 * level,
      maxHp: 80 + (level - 1) * 60,
      damage: 0,
      cooldown: 0,
      range: 0,
      visualId: "door00",
    })),
  },
  tarPit: {
    displayName: "Tar Pit",
    limit: 20,
    walkable: true,
    zombieWalkable: true,
    zombieSpeedScale: 0.4,
    levels: buildingLevels((level) => ({
      wood: 8 * level,
      stone: 8 * level,
      gold: level === 1 ? 0 : 15 * level,
      maxHp: 60 + 40 * level,
      damage: 0,
      cooldown: 0,
      range: 0,
      visualId: "tarPit",
    })),
  },
} as const;
