export const ZOMBIES = {
  RADIUS: 11,
  HALF_LEN: 9,
  ATTACK_RANGE: 40,
  ATTACK_COOLDOWN_MS: 1000,
  types: {
    0: { id: "normal", speed: 70, maxHp: 30, damage: 5, spawnWeight: 1, minWave: 1, visualId: "zombieNormal", visualScale: 0.55, radius: 11, halfLen: 9, attackRange: 30, attackCooldownMs: 1000 },
    1: { id: "skeleton", speed: 105, maxHp: 25, damage: 8, spawnWeight: 0.6, minWave: 4, visualId: "zombieSkeleton", visualScale: 0.55, radius: 11, halfLen: 9, attackRange: 35, attackCooldownMs: 800 },
    2: { id: "tank", speed: 50, maxHp: 120, damage: 15, spawnWeight: 0.3, minWave: 8, visualId: "zombieTank", visualScale: 0.88, radius: 18, halfLen: 14, attackRange: 45, attackCooldownMs: 1500, focus: "castle" },
    3: { id: "dog", speed: 170, maxHp: 20, damage: 10, spawnWeight: 0.4, minWave: 6, visualId: "zombieDog", visualScale: 0.55, radius: 12, halfLen: 10, capsuleAxis: "x", attackRange: 40, attackCooldownMs: 700 },
    4: { id: "puker", speed: 68, maxHp: 25, damage: 12, spawnWeight: 0.2, minWave: 11, visualId: "zombiePuker", visualScale: 0.45, radius: 9, halfLen: 7, attackRange: 220, attackCooldownMs: 1400, ranged: true, projectile: "puke" },
    5: { id: "boomer", speed: 80, maxHp: 100, damage: 50, spawnWeight: 0.3, minWave: 13, visualId: "zombieBoomer", visualScale: 0.30, radius: 14, halfLen: 10, attackRange: 52, aoeRadius: 80, explodes: true, fuseMs: 1000 },
    6: { id: "bigTank", speed: 60, maxHp: 650, damage: 35, spawnWeight: 0, bossCost: 10, visualId: "zombieTank", visualScale: 1.28, radius: 26, halfLen: 20, knockback: 200, focus: "castle", attackRange: 60, attackCooldownMs: 1500 },
    7: { id: "warlock", speed: 60, maxHp: 400, damage: 25, spawnWeight: 0, bossCost: 20, visualId: "zombieWarlock", visualScale: 0.62, radius: 13, halfLen: 11, attackRange: 300, attackCooldownMs: 1800, ranged: true, projectile: "fireball" },
    8: { id: "bigDog", speed: 190, maxHp: 450, damage: 30, spawnWeight: 0, bossCost: 30, visualId: "zombieDog", visualScale: 0.88, radius: 18, halfLen: 16, capsuleAxis: "x", focus: "player", attackRange: 50, attackCooldownMs: 800 },
  },
} as const;

export const WAVES = {
  PHASE_DAY: 0,
  PHASE_NIGHT: 1,
  DAY_DURATION_MS: 60000,
  NIGHT_DURATION_MS: 60000,
  SPAWN_CAP_BASE: 1,
  SPAWN_CAP_PER_WAVE: 3,
  /** Hard ceiling on living zombies per party. */
  SPAWN_CAP_MAX: 96,
  /** Total zombies spawned for one party in one night (not living). Scales with members. */
  NIGHT_SPAWN_TOTAL_BASE: 10,
  NIGHT_SPAWN_TOTAL_PER_WAVE: 8,
  NIGHT_SPAWN_TOTAL_PER_MEMBER: 0.9,
  NIGHT_SPAWN_TOTAL_MAX: 1000,
  SPAWN_COOLDOWN_MIN: 0.5,
  SPAWN_COOLDOWN_RANDOM: 1.5,
  /** Stop night spawns this many ms before day. 0 = spawn until phase end. */
  SPAWN_STOP_BEFORE_END_MS: 10000,
  /** How many regular zombies share one rolled spawn point before the next reroll. */
  SPAWN_SITE_USES: 4,
  /** Ring around the party Castle. Reroll if the point is off the map. */
  SPAWN_RADIUS_MIN: 750,
  SPAWN_RADIUS_MAX: 950,
  // Wave number → boss budget. Missing or 0 = no bosses. Exact cost match wins; else a mix that sums to the budget.
  bossBudget: {
    5: 10,
    10: 20,
    15: 30,
    20: 40,
    25: 50,
    30: 60,
    35: 70,
    40: 80,
    45: 90,
    50: 100,
    55: 110,
    60: 120,
    65: 130,
    70: 140,
    75: 150,
    80: 160,
    85: 170,
  },
} as const;
