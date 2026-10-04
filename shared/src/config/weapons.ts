/** `cone` is degrees (half-angle). Combat converts with weaponConeRad.
 * `heldScale` 1 = default held size, 2 = twice as big.
 * `idleAngleOffsetDeg` adds to the shared -45° idle (positive = up). */
export const WEAPONS = {
  pickaxe: { damage: 8, range: 60, cooldown: 500, cone: 45, amount: 5, repair: 8, visualId: "pickaxe00", heldScale: 2, idleAngleOffsetDeg: 0 },
  bow: { damage: 25, range: 600, cooldown: 800, cone: 1, visualId: "bow00", heldScale: 0.8, idleAngleOffsetDeg: 0 },
  sword: { damage: 20, range: 65, cooldown: 400, cone: 60, visualId: "sword00", heldScale: 1, idleAngleOffsetDeg: 0 },
  hammer: { damage: 24, range: 65, cooldown: 750, cone: 80, knockback: 120, visualId: "hammer00", heldScale: 1.45, idleAngleOffsetDeg: 20 },
  fireball: { damage: 22, range: 420, cooldown: 1400, cone: 1, aoeRadius: 80, visualId: "fireball00", heldScale: 0.7, idleAngleOffsetDeg: 0 },
  spear: { damage: 20, range: 140, cooldown: 450, cone: 5, visualId: "spear00", heldScale: 0.6, idleAngleOffsetDeg: -30 },
  staff: { damage: 14, range: 420, cooldown: 900, cone: 8, chainCount: 3, chainRange: 130, visualId: "staff00", heldScale: 0.65, idleAngleOffsetDeg: 30 },
} as const;

export const ITEMS = {
  potion: { heal: 100, maxStack: 10, cooldown: 500, visualId: "potion00", heldScale: 1, idleAngleOffsetDeg: 0 },
} as const;
