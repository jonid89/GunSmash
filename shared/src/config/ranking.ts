/** This-match ranking (HUD). Session stats only — wallets and gold are not used. */
export const RANKING = {
  maxRows: 10,
  pointsPerResource: 1,
  pointsPerKill: 20,
  pointsPerWaveAfterFirst: 50,
  /** List type size in rem (tracks HUD scale). */
  fontSizeRem: 0.8,
  /** Title size in rem. */
  titleFontSizeRem: 0.9,
  /** Name / score / rank color. Hex `0xRRGGBB`. */
  color: 0xf8fafc,
  /** Your row. Hex `0xRRGGBB`. */
  selfColor: 0xedd8a2,
  /** Panel fill. Alpha 0 = no background. */
  background: 0x0f0f12,
  backgroundAlpha: 0,
} as const;
