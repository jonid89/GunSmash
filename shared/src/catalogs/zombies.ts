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

export const ZOMBIE_CATALOG: Record<ZombieType, ZombieStats> = {
  [ZombieType.NORMAL]: { speed: 100, maxHp: 30, damage: 10 },
  [ZombieType.FAST]: { speed: 160, maxHp: 15, damage: 5 },
  [ZombieType.TANK]: { speed: 50, maxHp: 100, damage: 25 },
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
    return ZOMBIE_CATALOG[type];
  }
  return ZOMBIE_CATALOG[ZombieType.NORMAL];
}

export function pickZombieType(waveIndex: number): ZombieType {
  const roll = Math.random();
  if (waveIndex >= 5) {
    if (roll < 0.15) {
      return ZombieType.TANK;
    }
    if (roll < 0.45) {
      return ZombieType.FAST;
    }
    return ZombieType.NORMAL;
  }
  if (waveIndex >= 3) {
    if (roll < 0.3) {
      return ZombieType.FAST;
    }
    return ZombieType.NORMAL;
  }
  return ZombieType.NORMAL;
}
