import { GAME_CONFIG } from "../GameConfig.js";
import type { Capsule, CapsuleAxis } from "../math/collision.js";
import {
  BIPED_RIG,
  bipedSpriteWorldHeight,
  COLLISION_TO_SPRITE,
  playerSpriteWorldHeight,
} from "./rig.js";

export type ZombieTypeDef = {
  id: string;
  speed: number;
  maxHp: number;
  damage: number;
  spawnWeight: number;
  minWave?: number;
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
  bossCost?: number;
  projectile?: "puke" | "fireball";
  knockback?: number;
  focus?: "castle" | "player";
  capsuleAxis?: "x" | "y";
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
    speed: 75,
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
  const height = zombieCollisionHeight(type);
  if (zombieCapsuleAxis(type) === "x") {
    return (height / 2) * DOG_SLIM;
  }
  const configured = zombieDef(type).radius ?? GAME_CONFIG.ZOMBIES.RADIUS;
  return Math.min(configured, height / 2);
}

export function zombieHalfLen(type: number): number {
  if (zombieCapsuleAxis(type) === "x") {
    return Math.max(0, dogBodyWorldWidth(type) / 2 - zombieRadius(type));
  }
  return Math.max(0, zombieCollisionHeight(type) / 2 - zombieRadius(type));
}

export function zombieCapsuleAxis(type: number): CapsuleAxis {
  return zombieDef(type).capsuleAxis === "x" ? "x" : "y";
}

export function zombieCapsule(x: number, y: number, type: number): Capsule {
  const radius = zombieRadius(type);
  const halfLen = zombieHalfLen(type);
  const axis = zombieCapsuleAxis(type);
  return axis === "x" ? { x, y, radius, halfLen, axis } : { x, y, radius, halfLen };
}

export function playerRadius(): number {
  const height = playerCollisionHeight();
  return Math.min(GAME_CONFIG.PLAYER.RADIUS, height / 2);
}

export function playerHalfLen(): number {
  return Math.max(0, playerCollisionHeight() / 2 - playerRadius());
}

export function zombieExtent(type: number): number {
  const radius = zombieRadius(type);
  if (zombieCapsuleAxis(type) === "x") {
    return radius;
  }
  return radius + zombieHalfLen(type);
}

export function zombieQueryExtent(type: number): number {
  const capsule = zombieCapsule(0, 0, type);
  const along = capsule.radius + capsule.halfLen;
  if (capsule.axis === "x") {
    return Math.abs(capsule.x) + along;
  }
  return along;
}

export function zombieVisualScale(type: number): number {
  return zombieDef(type).visualScale ?? 0.55;
}

export function zombieRadiusMax(): number {
  return Math.max(...listZombieTypes().map((entry) => zombieRadius(entry.type)), GAME_CONFIG.ZOMBIES.RADIUS);
}

export function zombieExtentMax(): number {
  return Math.max(
    ...listZombieTypes().map((entry) => zombieQueryExtent(entry.type)),
    GAME_CONFIG.ZOMBIES.RADIUS + GAME_CONFIG.ZOMBIES.HALF_LEN,
  );
}

export function playerExtent(): number {
  return playerRadius() + playerHalfLen();
}

/** Horizontal dog colliders/hurtboxes are shorter on Y than a biped of the same scale. */
export const DOG_SLIM = 0.62;

/** Display width of the dog body in source pixels. `ZombieView` fits the sprite to this. */
export const DOG_BODY_SRC_W = 176;
const RIG_BODY_W = 36;
const RIG_BODY_SRC_W = 122;

function dogBodyWorldWidth(type: number): number {
  return DOG_BODY_SRC_W * (RIG_BODY_W / RIG_BODY_SRC_W) * zombieVisualScale(type);
}

function playerCollisionHeight(): number {
  return playerSpriteWorldHeight() * COLLISION_TO_SPRITE;
}

function zombieSpriteWorldHeight(type: number): number {
  const def = zombieDef(type);
  const headSrcH = def.id === "puker" ? BIPED_RIG.pukerHeadSrcH : BIPED_RIG.headSrcH;
  const bodySrcW = def.id === "boomer" ? BIPED_RIG.boomerBodySrcW : BIPED_RIG.bodySrcW;
  return bipedSpriteWorldHeight(zombieVisualScale(type), headSrcH, bodySrcW);
}

function zombieCollisionHeight(type: number): number {
  if (zombieCapsuleAxis(type) === "x") {
    return playerSpriteWorldHeight() * (zombieVisualScale(type) / GAME_CONFIG.PLAYER.SPRITE_SCALE) * COLLISION_TO_SPRITE;
  }
  return zombieSpriteWorldHeight(type) * COLLISION_TO_SPRITE;
}

export function isBossZombie(type: number): boolean {
  return (zombieDef(type).bossCost ?? 0) > 0;
}

export function waveBossBudget(waveIndex: number): number {
  const table = GAME_CONFIG.WAVES.bossBudget as Record<number, number | undefined>;
  return table[waveIndex] ?? 0;
}

export function isBossWave(waveIndex: number): boolean {
  return waveBossBudget(waveIndex) > 0;
}

/** Living zombies allowed for one party at once. */
export function nightLivingCap(waveIndex: number): number {
  const waves = GAME_CONFIG.WAVES;
  return Math.max(
    0,
    Math.min(waves.SPAWN_CAP_MAX, Math.floor(waves.SPAWN_CAP_BASE + waveIndex * waves.SPAWN_CAP_PER_WAVE)),
  );
}

/** Max zombies spawned for one party during a single night. */
export function nightSpawnTotal(waveIndex: number, partySize: number): number {
  const waves = GAME_CONFIG.WAVES;
  const members = Math.max(1, partySize);
  const raw =
    (waves.NIGHT_SPAWN_TOTAL_BASE + waveIndex * waves.NIGHT_SPAWN_TOTAL_PER_WAVE) *
    members *
    waves.NIGHT_SPAWN_TOTAL_PER_MEMBER;
  return Math.max(0, Math.min(waves.NIGHT_SPAWN_TOTAL_MAX, Math.floor(raw)));
}

export function pickZombieType(waveIndex: number): number {
  const candidates = listZombieTypes().filter(
    (entry) => waveIndex >= (entry.minWave ?? 0) && entry.spawnWeight > 0 && !isBossZombie(entry.type),
  );
  if (candidates.length === 0) {
    return firstZombieType();
  }
  return pickWeighted(candidates, (entry) => entry.spawnWeight) ?? firstZombieType();
}

/** Types to spawn as the boss pack. Empty if the wave has no budget or no exact fill. */
export function planBossSpawns(waveIndex: number): number[] {
  const budget = waveBossBudget(waveIndex);
  if (budget <= 0) {
    return [];
  }
  const bosses = listZombieTypes().filter((entry) => isBossZombie(entry.type));
  if (bosses.length === 0) {
    return [];
  }
  const exact = bosses.filter((entry) => (entry.bossCost ?? 0) === budget);
  if (exact.length === 1) {
    const only = exact[0];
    return only ? [only.type] : [];
  }
  if (exact.length > 1) {
    const pick = exact[Math.floor(Math.random() * exact.length)];
    return pick ? [pick.type] : [];
  }
  const combos = exactBudgetCombos(bosses, budget);
  if (combos.length === 0) {
    return [];
  }
  return combos[Math.floor(Math.random() * combos.length)] ?? [];
}

function exactBudgetCombos(bosses: ZombieTypeEntry[], budget: number): number[][] {
  const combos: number[][] = [];
  const acc: number[] = [];
  const walk = (remaining: number, start: number): void => {
    if (remaining === 0) {
      combos.push([...acc]);
      return;
    }
    for (let i = start; i < bosses.length; i += 1) {
      const boss = bosses[i];
      if (!boss) {
        continue;
      }
      const cost = boss.bossCost ?? 0;
      if (cost <= 0 || cost > remaining) {
        continue;
      }
      acc.push(boss.type);
      walk(remaining - cost, i);
      acc.pop();
    }
  };
  walk(budget, 0);
  return combos;
}

function pickWeighted(
  entries: ZombieTypeEntry[],
  weightOf: (entry: ZombieTypeEntry) => number,
): number | undefined {
  const total = entries.reduce((sum, entry) => sum + weightOf(entry), 0);
  if (total <= 0) {
    return entries[entries.length - 1]?.type;
  }
  let roll = Math.random() * total;
  for (const entry of entries) {
    roll -= weightOf(entry);
    if (roll <= 0) {
      return entry.type;
    }
  }
  return entries[entries.length - 1]?.type;
}

export function defaultZombieType(): number {
  return firstZombieType();
}
