const BUILDING_MAX_LEVEL = 10;
const TOWER_VISUALS = ["tower00", "tower01", "tower02"] as const;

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
  const cannon = kind === "cannon";
  return buildingLevels((level) => {
    const row: BuildingLevelRow = {
      wood: level === 1 ? 20 : 30 + 10 * level,
      stone: cannon
        ? level === 1
          ? 10
          : 12 * level
        : level === 1
          ? 10
          : level === 2
            ? 20
            : 16 * level,
      gold: level === 1 ? 0 : 15 * level,
      maxHp: cannon ? 130 + 50 * level : 100 + 50 * level,
      damage: cannon ? 10 + 4 * level : 5 + 5 * level,
      cooldown: cannon ? Math.max(400, 1600 - 200 * level) : Math.max(150, 600 - 100 * level),
      range: 150 + Math.max(0, level - 2) * 25,
      visualId: TOWER_VISUALS[(level - 1) % TOWER_VISUALS.length] ?? "tower00",
    };
    if (cannon) {
      row.aoeRadius = 60 + 10 * level;
    }
    return row;
  });
}

export const BUILDINGS = {
  SELL_REFUND: 0.5,
  MAX_LEVEL: 10,
  stash: {
    displayName: "Castle",
    limit: 1,
    goldPerSecond: 4,
    levels: buildingLevels((level) => ({
      wood: level === 1 ? 0 : 24 * level,
      stone: level === 1 ? 0 : 24 * level,
      gold: level === 1 ? 0 : 40 * level,
      maxHp: 400 + 100 * level,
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
      wood: level === 1 ? 10 : level % 2 === 1 ? 8 * level : 0,
      stone: level === 1 ? 0 : 12 * level,
      gold: level === 1 ? 0 : 10 * level,
      maxHp: level === 1 ? 100 : 100 + 100 * level,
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
} as const;
