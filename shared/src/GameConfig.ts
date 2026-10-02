/**
 * Game balance — edit this file to tune the game.
 * Engine wiring (Colyseus messages, schema) lives elsewhere; numbers live here.
 *
 * Adding a building level: append the next numeric key under that building's `levels`.
 * Adding a zombie type: append a numeric key under `ZOMBIES.types` (id, stats, spawnWeight, visualId).
 * Client art is selected by `visualId` (e.g. wall00, wall01) in the client visual registry.
 */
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
    RADIUS: 18,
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
    stash: {
      displayName: "Castle",
      limit: 1,
      goldPerSecond: 10,
      levels: {
        1: { wood: 0, stone: 0, maxHp: 500, damage: 0, cooldown: 0, range: 0, visualId: "stash00" },
      },
    },
    wall: {
      displayName: "Wall",
      limit: 50,
      levels: {
        1: { wood: 10, stone: 0, maxHp: 100, damage: 0, cooldown: 0, range: 0, visualId: "wall00" },
        2: { wood: 0, stone: 20, maxHp: 300, damage: 0, cooldown: 0, range: 0, visualId: "wall01" },
      },
    },
    arrowTower: {
      displayName: "Arrow Tower",
      limit: 8,
      levels: {
        1: { wood: 300, stone: 10, maxHp: 150, damage: 10, cooldown: 500, range: 150, visualId: "tower00" },
        2: { wood: 40, stone: 20, maxHp: 200, damage: 15, cooldown: 400, range: 150, visualId: "tower01" },
        3: { wood: 40, stone: 80, maxHp: 250, damage: 20, cooldown: 300, range: 200, visualId: "tower02" },
      },
    },
    mageTower: {
      displayName: "Mage Tower",
      limit: 8,
      levels: {
        1: { wood: 300, stone: 10, maxHp: 150, damage: 10, cooldown: 500, range: 150, visualId: "tower00" },
        2: { wood: 40, stone: 20, maxHp: 200, damage: 15, cooldown: 400, range: 150, visualId: "tower01" },
        3: { wood: 40, stone: 80, maxHp: 250, damage: 20, cooldown: 300, range: 200, visualId: "tower02" },
      },
    },
    cannonTower: {
      displayName: "Cannon Tower",
      limit: 8,
      levels: {
        1: { wood: 300, stone: 20, maxHp: 180, damage: 14, cooldown: 1400, range: 150, aoeRadius: 70, visualId: "tower00" },
        2: { wood: 40, stone: 30, maxHp: 220, damage: 18, cooldown: 1200, range: 160, aoeRadius: 80, visualId: "tower01" },
        3: { wood: 40, stone: 80, maxHp: 280, damage: 24, cooldown: 1000, range: 180, aoeRadius: 90, visualId: "tower02" },
      },
    },
    door: {
      displayName: "Door",
      limit: 50,
      walkable: true,
      levels: {
        1: { wood: 10, stone: 0, maxHp: 80, damage: 0, cooldown: 0, range: 0, visualId: "door00" },
      },
    },
  },

  ZOMBIES: {
    RADIUS: 18,
    ATTACK_RANGE: 40,
    ATTACK_COOLDOWN_MS: 1000,
    types: {
      0: { id: "normal", speed: 100, maxHp: 32, damage: 10, spawnWeight: 1, minWave: 0, visualId: "zombieNormal" },
      1: { id: "skeleton", speed: 160, maxHp: 15, damage: 5, spawnWeight: 0.3, minWave: 3, visualId: "zombieSkeleton" },
      2: { id: "tank", speed: 50, maxHp: 100, damage: 25, spawnWeight: 0.15, minWave: 5, visualId: "zombieTank" },
      3: { id: "dog", speed: 260, maxHp: 18, damage: 12, spawnWeight: 0.25, minWave: 2, visualId: "zombieDog" },
      4: {
        id: "puker",
        speed: 85,
        maxHp: 22,
        damage: 7,
        spawnWeight: 0.22,
        minWave: 4,
        visualId: "zombiePuker",
        attackRange: 240,
        attackCooldownMs: 1400,
        ranged: true,
      },
      5: {
        id: "boomer",
        speed: 65,
        maxHp: 48,
        damage: 30,
        spawnWeight: 0.12,
        minWave: 6,
        visualId: "zombieBoomer",
        attackRange: 52,
        aoeRadius: 120,
        explodes: true,
        fuseMs: 800,
      },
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
    bow: { gold: 50 },
    sword: { gold: 100 },
    mace: { gold: 125 },
    fireball: { gold: 90 },
    spear: { gold: 80 },
    staff: { gold: 150 },
    armor: { gold: 150, maxHp: 50 },
    potion: { gold: 25 },
  },
} as const;

export type GameConfig = typeof GAME_CONFIG;
