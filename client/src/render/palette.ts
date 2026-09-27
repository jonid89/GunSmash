/**
 * Bright Plants vs. Zombies-style palette.
 * Sprites should stay light/grayscale; Pixi multiplies these tints on top.
 * `applyPaletteToDocument()` copies the same values into CSS variables.
 */
export const PALETTE = {
  player: {
    skin: 0xf6d5b0,
    legs: 0x8b5a2b,
  },
  zombie: {
    skin: 0x8bc34a,
    shirt: 0xff8a3c,
    legs: 0x8b5a2b,
  },
  world: {
    grass: 0x5dad46,
    grassEdge: 0x3e8a32,
    night: 0x1a2744,
    canvas: 0x87c5e8,
  },
  status: {
    hpGood: 0x7cdb4e,
    hpBad: 0xef4444,
    hpTrack: 0x1f2937,
  },
  resource: {
    wood: 0x4caf50,
    stone: 0x9ca3af,
  },
  accent: {
    gold: 0xfacc15,
    day: 0xfacc15,
    nightHud: 0x38bdf8,
  },
  fx: {
    slash: 0xffffff,
    fire: 0xf97316,
    fireEdge: 0xfbbf24,
    arrow: 0x60a5fa,
    spear: 0xe2e8f0,
    lightning: 0xbfdbfe,
    lightningCore: 0xffffff,
    collect: 0xffffff,
  },
  minimap: {
    fill: 0x1e4d1e,
    border: 0x4caf50,
    you: 0xf8fafc,
    other: 0x9ca3af,
    stash: 0xfacc15,
  },
  ui: {
    bg: 0x141418,
    panel: 0x27272a,
    border: 0x3f3f46,
    text: 0xe8e8ed,
    danger: 0xff1f1f,
    dangerStroke: 0x3f0000,
    dangerText: 0xfca5a5,
  },
} as const;

export function toCss(color: number): string {
  return `#${color.toString(16).padStart(6, "0")}`;
}

export function applyPaletteToDocument(): void {
  const root = document.documentElement.style;
  const vars: Record<string, number> = {
    "--player-skin": PALETTE.player.skin,
    "--zombie-skin": PALETTE.zombie.skin,
    "--zombie-shirt": PALETTE.zombie.shirt,
    "--legs": PALETTE.player.legs,
    "--grass": PALETTE.world.grass,
    "--canvas": PALETTE.world.canvas,
    "--hp-good": PALETTE.status.hpGood,
    "--hp-bad": PALETTE.status.hpBad,
    "--hp-track": PALETTE.status.hpTrack,
    "--accent-gold": PALETTE.accent.gold,
    "--accent-night": PALETTE.accent.nightHud,
    "--ui-bg": PALETTE.ui.bg,
    "--ui-panel": PALETTE.ui.panel,
    "--ui-border": PALETTE.ui.border,
    "--ui-text": PALETTE.ui.text,
    "--ui-danger": PALETTE.ui.danger,
    "--ui-danger-text": PALETTE.ui.dangerText,
  };
  for (const [name, color] of Object.entries(vars)) {
    root.setProperty(name, toCss(color));
  }
}
