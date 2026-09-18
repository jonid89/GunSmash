/**
 * Game balance — edit this file to tune the game.
 * Engine wiring (Colyseus messages, schema) lives elsewhere; numbers live here.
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
        1: { wood: 0, stone: 0, maxHp: 500, damage: 0, cooldown: 0, range: 0 },
      },
    },
    wall: {
      maxPerPlayer: Number.POSITIVE_INFINITY,
      levels: {
        1: { wood: 10, stone: 0, maxHp: 100, damage: 0, cooldown: 0, range: 0 },
        2: { wood: 0, stone: 20, maxHp: 300, damage: 0, cooldown: 0, range: 0 },
      },
    },
    tower: {
      maxPerPlayer: Number.POSITIVE_INFINITY,
      levels: {
        1: { wood: 20, stone: 10, maxHp: 150, damage: 10, cooldown: 500, range: 150 },
        2: { wood: 10, stone: 25, maxHp: 200, damage: 20, cooldown: 300, range: 200 },
      },
    },
  },

  ZOMBIES: {
    RADIUS: 12,
    ATTACK_RANGE: 40,
    ATTACK_COOLDOWN_MS: 1000,
    types: {
      0: { speed: 100, maxHp: 30, damage: 10 },
      1: { speed: 160, maxHp: 15, damage: 5 },
      2: { speed: 50, maxHp: 100, damage: 25 },
    },
    /** First matching row with minWave <= current wave (list highest wave first). */
    mix: [
      { minWave: 5, tank: 0.15, fast: 0.3 },
      { minWave: 3, tank: 0, fast: 0.3 },
    ],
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
