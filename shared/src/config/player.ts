export const PLAYER = {
  SPEED: 160,
  MAX_HP: 100,
  RADIUS: 16,
  HALF_LEN: 12,
  /** PvP hitscan circle. Collision debug draws this as the damage area. */
  HIT_RADIUS: 22,
  /** Must match the client hero figure scale. */
  SPRITE_SCALE: 0.65,
  REGEN_PER_SECOND: 0,
  REGEN_DELAY_MS: 5000,
  DEFAULT_NAME: "Survivor",
  NAME_MAX_LENGTH: 16,
} as const;

export function sanitizePlayerName(raw: unknown): string {
  const text = typeof raw === "string" ? raw : "";
  const trimmed = text.replace(/\s+/g, " ").trim().slice(0, PLAYER.NAME_MAX_LENGTH);
  return trimmed.length > 0 ? trimmed : PLAYER.DEFAULT_NAME;
}

export function sanitizePartyId(raw: unknown): string | undefined {
  const text = typeof raw === "string" ? raw.trim() : "";
  return /^[A-Za-z0-9_-]{2,64}$/.test(text) ? text : undefined;
}
