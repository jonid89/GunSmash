/**
 * Game balance — edit this file to tune the game.
 * Engine wiring (Colyseus messages, schema) lives elsewhere; numbers live here.
 *
 * Adding a building level: append the next numeric key under that building's `levels`.
 * Adding a zombie type: append a numeric key under `ZOMBIES.types` (id, stats, spawnWeight, visualId).
 * Bosses: `bossCost` on the type, `bossBudget` on the wave. Exact cost match spawns that boss; else a mix that sums exactly.
 * Client art is selected by `visualId` (e.g. wall00, wall01) in the client visual registry.
 */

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

export const GAME_CONFIG = {
  WORLD: {
    TICK_RATE: 20,
    TICK_MS: 50,
    MAX_PLAYERS: 16,
    GRID_SIZE: 40,
    MAP: {
      minX: 0,
      minY: 0,
      maxX: 3000,
      maxY: 3000,
      width: 3000,
      height: 3000,
    },
  },

  // Client camera only. 1 = 1 world pixel on screen. Raise to zoom in.
  VIEW: {
    ZOOM: 2,
  },

  PLAYER: {
    SPEED: 200,
    MAX_HP: 100,
    RADIUS: 16,
    HALF_LEN: 12,
    REGEN_PER_SECOND: 2,
    REGEN_DELAY_MS: 5000,
  },

  // `cone` is degrees (half-angle). Combat converts with weaponConeRad.
  WEAPONS: {
    pickaxe: { damage: 8, range: 60, cooldown: 500, cone: 45, amount: 5, repair: 8, visualId: "pickaxe00" },
    bow: { damage: 25, range: 600, cooldown: 800, cone: 1, visualId: "bow00" },
    sword: { damage: 20, range: 65, cooldown: 400, cone: 60, visualId: "sword00" },
    mace: { damage: 24, range: 65, cooldown: 750, cone: 80, knockback: 120, visualId: "mace00" },
    fireball: { damage: 22, range: 420, cooldown: 1400, cone: 1, aoeRadius: 80, visualId: "fireball00" },
    spear: { damage: 20, range: 140, cooldown: 450, cone: 5, visualId: "spear00" },
    staff: { damage: 14, range: 420, cooldown: 900, cone: 8, chainCount: 3, chainRange: 130, visualId: "staff00" },
  },

  BUILDINGS: {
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
  },

  ZOMBIES: {
    RADIUS: 11,
    HALF_LEN: 9,
    ATTACK_RANGE: 40,
    ATTACK_COOLDOWN_MS: 1000,
    types: {
      0: { id: "normal", speed: 100, maxHp: 32, damage: 10, spawnWeight: 1, minWave: 0, visualId: "zombieNormal", visualScale: 0.55, radius: 11, halfLen: 9 },
      1: { id: "skeleton", speed: 160, maxHp: 15, damage: 5, spawnWeight: 0.3, minWave: 3, visualId: "zombieSkeleton", visualScale: 0.55, radius: 11, halfLen: 9 },
      2: { id: "tank", speed: 50, maxHp: 100, damage: 25, spawnWeight: 0.15, minWave: 5, visualId: "zombieTank", visualScale: 0.88, radius: 18, halfLen: 14 },
      3: { id: "dog", speed: 240, maxHp: 18, damage: 12, spawnWeight: 0.25, minWave: 2, visualId: "zombieDog", visualScale: 0.55, radius: 12, halfLen: 10 },
      4: { id: "puker", speed: 85, maxHp: 22, damage: 7, spawnWeight: 0.22, minWave: 4, visualId: "zombiePuker", visualScale: 0.45, radius: 9, halfLen: 7, attackRange: 240, attackCooldownMs: 1400, ranged: true },
      5: { id: "boomer", speed: 65, maxHp: 48, damage: 30, spawnWeight: 0.12, minWave: 6, visualId: "zombieBoomer", visualScale: 0.65, radius: 14, halfLen: 10, attackRange: 52, aoeRadius: 120, explodes: true, fuseMs: 800 },
      6: { id: "bigTank", speed: 38, maxHp: 420, damage: 55, spawnWeight: 0, bossCost: 10, visualId: "zombieTank", visualScale: 1.28, radius: 26, halfLen: 20, knockback: 120, focus: "stash" },
      7: { id: "warlock", speed: 70, maxHp: 180, damage: 22, spawnWeight: 0, bossCost: 20, visualId: "zombieWarlock", visualScale: 0.62, radius: 13, halfLen: 11, attackRange: 320, attackCooldownMs: 1600, ranged: true, projectile: "fireball" },
      8: { id: "bigDog", speed: 300, maxHp: 110, damage: 28, spawnWeight: 0, bossCost: 30, visualId: "zombieDog", visualScale: 0.88, radius: 18, halfLen: 16, focus: "player" },
    },
  },

  WAVES: {
    PHASE_DAY: 0,
    PHASE_NIGHT: 1,
    DAY_DURATION_MS: 30000,
    NIGHT_DURATION_MS: 30000,
    SPAWN_CAP_BASE: 3,
    SPAWN_CAP_PER_WAVE: 2,
    SPAWN_COOLDOWN_MIN: 1,
    SPAWN_COOLDOWN_RANDOM: 1,
    // Wave number → boss budget. Missing or 0 = no bosses. Exact cost match wins; else a mix that sums to the budget.
    bossBudget: {
      10: 10,
      20: 20,
      30: 30,
      40: 40,
      50: 50,
      60: 60,
      70: 70,
      80: 80,
      90: 90,
      100: 100,
    },
  },

  RESOURCES: {
    TREE_COUNT: 20,
    ROCK_COUNT: 20,
    TREE_RADIUS: 16,
    ROCK_SIZE: 22,
  },

  DECORATIONS: {
    GRASS_COUNT: 90,
    GRASS_SIZE: 28,
    GRASS_VISUAL_ID: "grass_deco",
  },

  ITEMS: {
    potion: { heal: 100, maxStack: 10, cooldown: 500, visualId: "potion00" },
  },

  SHOP: {
    bow: { gems: 50 },
    sword: { gems: 100 },
    mace: { gems: 125 },
    fireball: { gems: 90 },
    spear: { gems: 80 },
    staff: { gems: 150 },
    armor: { gems: 50, maxHp: 50 },
    potion: { gold: 100 },
    woodbundle: { gems: 5, grants: { wood: 250 } },
    stonebundle: { gems: 5, grants: { stone: 250 } },
    goldbundle: { gems: 10, grants: { gold: 200 } },
  },
} as const;

export type GameConfig = typeof GAME_CONFIG;
