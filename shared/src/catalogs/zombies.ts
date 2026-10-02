import { GAME_CONFIG } from "../GameConfig.js";

export type ZombieTypeDef = {
  id: string;
  speed: number;
  maxHp: number;
  damage: number;
  spawnWeight: number;
  minWave: number;
  visualId: string;
  visualScale?: number;
  radius?: number;
  halfLen?: number;
  attackRange?: number;
  attackCooldownMs?: number;
  aoeRadius?: number;
  ranged?: boolean;
  explodes?: boolean;
  fuseMs?: number;
};

export type ZombieTypeEntry = ZombieTypeDef & { type: number };

const TYPES = GAME_CONFIG.ZOMBIES.types as Record<number, ZombieTypeDef>;

function firstZombieType(): number {
  const keys = Object.keys(TYPES);
  return Number(keys[0] ?? 0);
}

/** Numeric ids keyed by config `id` (e.g. NORMAL, SKELETON, TANK, DOG). */
export const ZombieType = Object.fromEntries(
  Object.entries(TYPES).map(([key, def]) => [def.id.toUpperCase(), Number(key)]),
) as Record<string, number>;

export function listZombieTypes(): ZombieTypeEntry[] {
  return Object.entries(TYPES).map(([key, def]) => ({
    type: Number(key),
    ...def,
  }));
}

export function isZombieType(value: number): boolean {
  return Number.isInteger(value) && value in TYPES;
}

export function zombieDef(type: number): ZombieTypeDef {
  return TYPES[type] ?? TYPES[firstZombieType()] ?? {
    id: "normal",
    speed: 100,
    maxHp: 30,
    damage: 10,
    spawnWeight: 1,
    minWave: 0,
    visualId: "zombieNormal",
  };
}

export function zombieStats(type: number): Pick<ZombieTypeDef, "speed" | "maxHp" | "damage"> {
  const def = zombieDef(type);
  return { speed: def.speed, maxHp: def.maxHp, damage: def.damage };
}

export function zombieTypeById(id: string): number | undefined {
  const needle = id.trim().toLowerCase();
  if (!needle) {
    return undefined;
  }
  for (const [key, def] of Object.entries(TYPES)) {
    if (def.id.toLowerCase() === needle) {
      return Number(key);
    }
  }
  return undefined;
}

export function parseZombieTypeToken(value: string | undefined): number | undefined {
  if (!value) {
    return undefined;
  }
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) {
    const parsed = Number.parseInt(trimmed, 10);
    return isZombieType(parsed) ? parsed : undefined;
  }
  return zombieTypeById(trimmed);
}

export function zombieAttackRange(type: number): number {
  return zombieDef(type).attackRange ?? GAME_CONFIG.ZOMBIES.ATTACK_RANGE;
}

export function zombieAttackCooldownSec(type: number): number {
  const ms = zombieDef(type).attackCooldownMs ?? GAME_CONFIG.ZOMBIES.ATTACK_COOLDOWN_MS;
  return ms / 1000;
}

export function zombieAoeRadius(type: number): number {
  return zombieDef(type).aoeRadius ?? 0;
}

export function zombieVisualId(type: number): string {
  return zombieDef(type).visualId;
}

export function zombieRadius(type: number): number {
  return zombieDef(type).radius ?? GAME_CONFIG.ZOMBIES.RADIUS;
}

export function zombieHalfLen(type: number): number {
  return zombieDef(type).halfLen ?? GAME_CONFIG.ZOMBIES.HALF_LEN;
}

export function zombieExtent(type: number): number {
  return zombieRadius(type) + zombieHalfLen(type);
}

export function zombieVisualScale(type: number): number {
  return zombieDef(type).visualScale ?? 0.55;
}

export function zombieRadiusMax(): number {
  return Math.max(...listZombieTypes().map((entry) => zombieRadius(entry.type)), GAME_CONFIG.ZOMBIES.RADIUS);
}

export function zombieExtentMax(): number {
  return Math.max(
    ...listZombieTypes().map((entry) => zombieExtent(entry.type)),
    GAME_CONFIG.ZOMBIES.RADIUS + GAME_CONFIG.ZOMBIES.HALF_LEN,
  );
}

export function playerExtent(): number {
  return GAME_CONFIG.PLAYER.RADIUS + GAME_CONFIG.PLAYER.HALF_LEN;
}

export function pickZombieType(waveIndex: number): number {
  const candidates = listZombieTypes().filter(
    (entry) => waveIndex >= entry.minWave && entry.spawnWeight > 0,
  );
  if (candidates.length === 0) {
    return firstZombieType();
  }
  const total = candidates.reduce((sum, entry) => sum + entry.spawnWeight, 0);
  let roll = Math.random() * total;
  for (const entry of candidates) {
    roll -= entry.spawnWeight;
    if (roll <= 0) {
      return entry.type;
    }
  }
  return candidates[candidates.length - 1]?.type ?? firstZombieType();
}

export function defaultZombieType(): number {
  return firstZombieType();
}
