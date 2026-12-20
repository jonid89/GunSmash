export const CONSUMABLE_KIND = {
  SHIELD: "shield",
  HEALTH: "health",
  SPEED: "speed",
} as const;

export type ConsumableKind = (typeof CONSUMABLE_KIND)[keyof typeof CONSUMABLE_KIND];

export const CONSUMABLES = {
  SHIELD_AMOUNT: 50,
  HEALTH_AMOUNT: 50,
  SPEED_MS: 6000,
  SPEED_MUL: 1.55,
  PICKUP_RADIUS: 30,
  RESPAWN_MS: 12_000,
  SPAWNS: [
    { id: "c0", kind: CONSUMABLE_KIND.SHIELD, x: 90, y: 75 },
    { id: "c1", kind: CONSUMABLE_KIND.HEALTH, x: 510, y: 75 },
    { id: "c2", kind: CONSUMABLE_KIND.SPEED, x: 300, y: 65 },
    { id: "c3", kind: CONSUMABLE_KIND.HEALTH, x: 90, y: 285 },
    { id: "c4", kind: CONSUMABLE_KIND.SHIELD, x: 510, y: 285 },
    { id: "c5", kind: CONSUMABLE_KIND.SPEED, x: 300, y: 295 },
  ],
} as const;

export function isConsumableKind(value: string | undefined): value is ConsumableKind {
  return value === CONSUMABLE_KIND.SHIELD || value === CONSUMABLE_KIND.HEALTH || value === CONSUMABLE_KIND.SPEED;
}

export function boostedMoveSpeed(base: number, speedUntil: number, now = Date.now()): number {
  return speedUntil > now ? base * CONSUMABLES.SPEED_MUL : base;
}
