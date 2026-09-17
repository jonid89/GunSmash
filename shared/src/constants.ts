export const TICK_RATE = 20;
export const TICK_MS = 1000 / TICK_RATE;

export const MAP_BOUNDS = {
  minX: 0,
  minY: 0,
  maxX: 3000,
  maxY: 3000,
  width: 3000,
  height: 3000,
} as const;

export const MAX_PLAYERS = 16;

export const PLAYER_SPEED = 200;
export const PLAYER_MAX_HP = 100;
export const PLAYER_RADIUS = 18;
export const PLAYER_REGEN_PER_SECOND = 2;
export const PLAYER_REGEN_DELAY = 5000;

export const ZOMBIE_SPEED = 100;
export const ZOMBIE_MAX_HP = 30;
export const ZOMBIE_DAMAGE = 10;
export const ZOMBIE_ATTACK_COOLDOWN = 1000;
export const ZOMBIE_ATTACK_RANGE = 40;
export const ZOMBIE_RADIUS = 12;

export const WEAPON_COOLDOWN = 200;
export const WEAPON_DAMAGE = 10;
export const WEAPON_RANGE = 480;
export const WEAPON_CONE_HALF = 0.28;

export const HARVEST_COOLDOWN = 500;
export const HARVEST_RANGE = 60;
export const HARVEST_AMOUNT = 5;

export const RESOURCE_TREE_RADIUS = 16;
export const RESOURCE_ROCK_SIZE = 22;

export const GRID_SIZE = 40;
export const SELL_REFUND = 0.5;
export const STASH_GOLD_PER_SECOND = 10;

export const TOWER_RANGE = 150;
export const TOWER_COOLDOWN = 500;
export const TOWER_DAMAGE = 10;

export const PHASE_DAY = 0;
export const PHASE_NIGHT = 1;
export const DAY_DURATION = 15000;
export const NIGHT_DURATION = 15000;
