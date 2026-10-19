/** HUD accents. Hex `0xRRGGBB`, alpha 0–1. Rebuild shared after edits. */
export const UI = {
  /** Glow on dock buttons (claimable quest / affordable shop). */
  notifyGlow: 0xedd8a2,
  notifyGlowAlpha: 0.4,
  /** Border on those dock buttons. */
  notifyEdge: 0xedd8a2,
  /** Fill for Claim / Buy / Upgrade. */
  actionFill: 0x17a414,
  actionFillAlpha: 0.3,
  /** Border on Claim / Buy / Upgrade. */
  actionEdge: 0x17a414,
  /** Glow around a Castle that can be upgraded. */
  castleGlow: 0xedd8a2,
  castleGlowAlpha: 0.4,
  castleGlowBlur: 10,
} as const;
