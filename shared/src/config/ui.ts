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
  /** Root px (1rem) on phones / coarse pointers. Smaller than `scale.xs`. */
  mobileFontSize: 12,
  /**
   * HUD size grades. Largest grade whose minWidth AND minHeight both fit wins.
   * `fontSize` is the root px size (1rem). Large 24 matches the old 150% HUD.
   */
  scale: {
    xs: { minWidth: 0, minHeight: 0, fontSize: 14 },
    small: { minWidth: 800, minHeight: 500, fontSize: 16 },
    medium: { minWidth: 1100, minHeight: 640, fontSize: 20 },
    large: { minWidth: 1500, minHeight: 840, fontSize: 24 },
    xl: { minWidth: 1920, minHeight: 1080, fontSize: 28 },
  },
} as const;
