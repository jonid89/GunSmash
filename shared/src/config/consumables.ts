export const CONSUMABLE_KIND = {
  SHIELD: "shield",
  HEALTH: "health",
  SPEED: "speed",
  BAZOOKA: "bazooka",
  SNIPER: "sniper",
  RADAR: "radar",
} as const;

export type ConsumableKind = (typeof CONSUMABLE_KIND)[keyof typeof CONSUMABLE_KIND];

export const CONSUMABLES = {
  SHIELD_AMOUNT: 50,
  HEALTH_AMOUNT: 50,
  SPEED_MS: 6000,
  SPEED_MUL: 1.55,
  RADAR_MS: 8000,
  WEAPON_SHOTS: 10,
  PICKUP_RADIUS: 30,
  RESPAWN_MS: 30_000,
  SPAWNS: [
    { id: "c0", kind: CONSUMABLE_KIND.SHIELD, x: 140, y: 90 },
    { id: "c1", kind: CONSUMABLE_KIND.HEALTH, x: 460, y: 90 },
    { id: "c2", kind: CONSUMABLE_KIND.SPEED, x: 300, y: 100 },
    { id: "c3", kind: CONSUMABLE_KIND.HEALTH, x: 140, y: 270 },
    { id: "c4", kind: CONSUMABLE_KIND.SHIELD, x: 460, y: 270 },
    { id: "c5", kind: CONSUMABLE_KIND.SPEED, x: 300, y: 260 },
    { id: "c6", kind: CONSUMABLE_KIND.BAZOOKA, x: 140, y: 180 },
    { id: "c7", kind: CONSUMABLE_KIND.SNIPER, x: 460, y: 180 },
    { id: "c8", kind: CONSUMABLE_KIND.RADAR, x: 300, y: 180 },
  ],
} as const;

export function isConsumableKind(value: string | undefined): value is ConsumableKind {
  return (
    value === CONSUMABLE_KIND.SHIELD ||
    value === CONSUMABLE_KIND.HEALTH ||
    value === CONSUMABLE_KIND.SPEED ||
    value === CONSUMABLE_KIND.BAZOOKA ||
    value === CONSUMABLE_KIND.SNIPER ||
    value === CONSUMABLE_KIND.RADAR
  );
}

export function boostedMoveSpeed(base: number, speedUntil: number, now = Date.now()): number {
  return speedUntil > now ? base * CONSUMABLES.SPEED_MUL : base;
}
