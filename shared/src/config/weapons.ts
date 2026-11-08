/** `cone` is degrees (half-angle). Combat converts with weaponConeRad.
 * `heldScale` 1 = default held size, 2 = twice as big.
 * `idleAngleOffsetDeg` adds to the shared -45° idle (positive = up).
 * Combat stats are level 1. `perLevel` is added for each extra level. */
export const WEAPON_PROGRESSION = {
  maxLevel: 5,
  minCooldown: 250,
} as const;

export const WEAPONS = {
  pickaxe: {
    damage: 5,
    range: 55,
    cooldown: 600,
    cone: 45,
    amount: 3,
    repair: 5,
    visualId: "pickaxe00",
    heldScale: 1.5,
    idleAngleOffsetDeg: 0,
    perLevel: { damage: 2, range: 1, cooldown: -15, amount: 1, repair: 1 },
  },
  bow: {
    damage: 10,
    range: 500,
    cooldown: 800,
    cone: 1,
    visualId: "bow00",
    heldScale: 0.95,
    idleAngleOffsetDeg: 0,
    perLevel: { damage: 4, range: 22, cooldown: -30 },
  },
  sword: {
    damage: 12,
    range: 65,
    cooldown: 650,
    cone: 60,
    visualId: "sword00",
    heldScale: 0.7,
    idleAngleOffsetDeg: 0,
    perLevel: { damage: 5, range: 2, cooldown: -15 },
  },
  hammer: {
    damage: 15,
    range: 65,
    cooldown: 850,
    cone: 80,
    knockback: 80,
    visualId: "hammer00",
    heldScale: 1.55,
    idleAngleOffsetDeg: 20,
    perLevel: { damage: 6, range: 2, cooldown: -15, knockback: 10 },
  },
  fireball: {
    damage: 14,
    range: 360,
    cooldown: 1600,
    cone: 1,
    aoeRadius: 75,
    visualId: "fireball00",
    heldScale: 0.7,
    idleAngleOffsetDeg: 0,
    perLevel: { damage: 5, range: 16, cooldown: -30, aoeRadius: 5 },
  },
  spear: {
    damage: 11,
    range: 125,
    cooldown: 520,
    cone: 30,
    visualId: "spear00",
    heldScale: 0.8,
    idleAngleOffsetDeg: -20,
    perLevel: { damage: 4, range: 8, cooldown: -15 },
  },
  staff: {
    damage: 8,
    range: 360,
    cooldown: 1000,
    cone: 8,
    chainCount: 1,
    chainRange: 100,
    visualId: "staff00",
    heldScale: 0.65,
    idleAngleOffsetDeg: 30,
    perLevel: { damage: 3, range: 16, cooldown: -15, chainCount: 0.25, chainRange: 8 },
  },
} as const;

export const ITEMS = {
  potion: { 
    heal: 40, 
    maxStack: 10, 
    cooldown: 1000, 
    visualId: "potion00", 
    heldScale: 1.1, 
    idleAngleOffsetDeg: 0 },
} as const;
