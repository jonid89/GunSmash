import { GAME_CONFIG } from "../GameConfig.js";

export const ZombieType = {
  NORMAL: 0,
  FAST: 1,
  TANK: 2,
} as const;

export type ZombieType = (typeof ZombieType)[keyof typeof ZombieType];

export type ZombieStats = {
  speed: number;
  maxHp: number;
  damage: number;
};

export function isZombieType(value: number): value is ZombieType {
  return (
    value === ZombieType.NORMAL ||
    value === ZombieType.FAST ||
    value === ZombieType.TANK
  );
}

export function zombieStats(type: number): ZombieStats {
  if (isZombieType(type)) {
    return GAME_CONFIG.ZOMBIES.types[type];
  }
  return GAME_CONFIG.ZOMBIES.types[ZombieType.NORMAL];
}

export function pickZombieType(waveIndex: number): ZombieType {
  const roll = Math.random();
  for (const row of GAME_CONFIG.ZOMBIES.mix) {
    if (waveIndex < row.minWave) {
      continue;
    }
    if (roll < row.tank) {
      return ZombieType.TANK;
    }
    if (roll < row.tank + row.fast) {
      return ZombieType.FAST;
    }
    return ZombieType.NORMAL;
  }
  return ZombieType.NORMAL;
}
