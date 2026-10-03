export const ZOMBIES = {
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
} as const;

export const WAVES = {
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
} as const;
