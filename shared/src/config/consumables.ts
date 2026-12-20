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
  SPAWN_MARGIN: 40,
  SPAWN_GAP: 56,
  KINDS: [
    CONSUMABLE_KIND.SHIELD,
    CONSUMABLE_KIND.HEALTH,
    CONSUMABLE_KIND.SPEED,
    CONSUMABLE_KIND.BAZOOKA,
    CONSUMABLE_KIND.SNIPER,
    CONSUMABLE_KIND.RADAR,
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
