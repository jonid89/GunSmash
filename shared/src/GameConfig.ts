/**
 * Game balance — edit this file to tune the game.
 * Engine wiring (Colyseus messages, schema) lives elsewhere; numbers live here.
 *
 * Adding a building level: append the next numeric key under that building's `levels`.
 * Adding a zombie type: append a numeric key under `ZOMBIES.types` (id, stats, spawnWeight, visualId).
 * Client art is selected by `visualId` (see client visual registry).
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

  PLAYER: {
    SPEED: 200,
    MAX_HP: 100,
    RADIUS: 18,
    REGEN_PER_SECOND: 2,
    REGEN_DELAY_MS: 5000,
  },

  WEAPONS: {
    GUN: {
      DAMAGE: 10,
      RANGE: 480,
      COOLDOWN_MS: 200,
      CONE_HALF: 0.28,
    },
    SWORD: {
      DAMAGE: 20,
      RANGE: 80,
      COOLDOWN_MS: 400,
      CONE_HALF: Math.PI / 4,
      UNLOCK_KILLS: 10,
    },
    HARVEST: {
      AMOUNT: 5,
      RANGE: 60,
      COOLDOWN_MS: 500,
    },
  },

  BUILDINGS: {
    SELL_REFUND: 0.5,
    stash: {
      maxPerPlayer: 1,
      goldPerSecond: 10,
      levels: {
        1: {
          wood: 0,
          stone: 0,
          maxHp: 500,
          damage: 0,
          cooldown: 0,
          range: 0,
          visualId: "stash",
        },
      },
    },
    wall: {
      maxPerPlayer: Number.POSITIVE_INFINITY,
      levels: {
        1: {
          wood: 10,
          stone: 0,
          maxHp: 100,
          damage: 0,
          cooldown: 0,
          range: 0,
          visualId: "wall_wood",
        },
        2: {
          wood: 0,
          stone: 20,
          maxHp: 300,
          damage: 0,
          cooldown: 0,
          range: 0,
          visualId: "wall_stone",
        },
      },
    },
    tower: {
      maxPerPlayer: Number.POSITIVE_INFINITY,
      levels: {
        1: {
          wood: 20,
          stone: 10,
          maxHp: 150,
          damage: 10,
          cooldown: 500,
          range: 150,
          visualId: "tower",
        },
        2: {
          wood: 10,
          stone: 25,
          maxHp: 200,
          damage: 20,
          cooldown: 300,
          range: 200,
          visualId: "tower_upgraded",
        },
      },
    },
  },

  ZOMBIES: {
    RADIUS: 12,
    ATTACK_RANGE: 40,
    ATTACK_COOLDOWN_MS: 1000,
    types: {
      0: {
        id: "normal",
        speed: 100,
        maxHp: 30,
        damage: 10,
        spawnWeight: 1,
        minWave: 0,
        visualId: "zombie_normal",
      },
      1: {
        id: "fast",
        speed: 160,
        maxHp: 15,
        damage: 5,
        spawnWeight: 0.3,
        minWave: 3,
        visualId: "zombie_fast",
      },
      2: {
        id: "tank",
        speed: 50,
        maxHp: 100,
        damage: 25,
        spawnWeight: 0.15,
        minWave: 5,
        visualId: "zombie_tank",
      },
    },
  },

  WAVES: {
    PHASE_DAY: 0,
    PHASE_NIGHT: 1,
    DAY_DURATION_MS: 15000,
    NIGHT_DURATION_MS: 15000,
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
} as const;

export type GameConfig = typeof GAME_CONFIG;
