/** `cone` is degrees (half-angle). Combat converts with weaponConeRad.
 * `heldScale` 1 = default held size, 2 = twice as big.
 * `idleAngleOffsetDeg` adds to the shared -45° idle (positive = up).
 * Combat stats are level 1. `perLevel` is added for each extra level. */
export const WEAPON_PROGRESSION = {
  maxLevel: 8,
  minCooldown: 250,
} as const;

export const WEAPONS = {
  pickaxe: {
    damage: 5,
    range: 52,
    cooldown: 650,
    cone: 45,
    amount: 3,
    repair: 5,
    visualId: "pickaxe00",
    heldScale: 2,
    idleAngleOffsetDeg: 0,
    perLevel: { damage: 2, range: 2, cooldown: -22, amount: 1, repair: 1 },
  },
  bow: {
    damage: 14,
    range: 480,
    cooldown: 1000,
    cone: 1,
    visualId: "bow00",
    heldScale: 0.8,
    idleAngleOffsetDeg: 0,
    perLevel: { damage: 4, range: 22, cooldown: -30 },
  },
  sword: {
    damage: 12,
    range: 58,
    cooldown: 520,
    cone: 60,
    visualId: "sword00",
    heldScale: 1,
    idleAngleOffsetDeg: 0,
    perLevel: { damage: 3, range: 2, cooldown: -18 },
  },
  hammer: {
    damage: 14,
    range: 58,
    cooldown: 920,
    cone: 80,
    knockback: 80,
    visualId: "hammer00",
    heldScale: 1.45,
    idleAngleOffsetDeg: 20,
    perLevel: { damage: 3, range: 2, cooldown: -24, knockback: 10 },
  },
  fireball: {
    damage: 12,
    range: 340,
    cooldown: 1700,
    cone: 1,
    aoeRadius: 55,
    visualId: "fireball00",
    heldScale: 0.7,
    idleAngleOffsetDeg: 0,
    perLevel: { damage: 3, range: 16, cooldown: -50, aoeRadius: 6 },
  },
  spear: {
    damage: 12,
    range: 110,
    cooldown: 560,
    cone: 5,
    visualId: "spear00",
    heldScale: 0.6,
    idleAngleOffsetDeg: -30,
    perLevel: { damage: 3, range: 8, cooldown: -18 },
  },
  staff: {
    damage: 8,
    range: 340,
    cooldown: 1100,
    cone: 8,
    chainCount: 2,
    chainRange: 100,
    visualId: "staff00",
    heldScale: 0.65,
    idleAngleOffsetDeg: 30,
    perLevel: { damage: 2, range: 16, cooldown: -32, chainCount: 0.25, chainRange: 8 },
  },
} as const;

export const ITEMS = {
  potion: { heal: 100, maxStack: 10, cooldown: 500, visualId: "potion00", heldScale: 1, idleAngleOffsetDeg: 0 },
} as const;
