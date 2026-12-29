import { GAME_CONFIG } from "@gunsmash/shared";

/**
 * Bright Plants vs. Zombies-style palette.
 * Sprites should stay light/grayscale; Pixi multiplies these tints on top.
 * `applyPaletteToDocument()` copies the same values into CSS variables.
 */
export const PALETTE = {
    player: {
      skin: 0xffdfba,
      legs: 0x5b3a29,
    },
    zombie: {
      skin: 0x9be836, // Punchy, electric lime green for that friendly/goofy undead vibe
      shirt: 0x332306,
      tankShirt: 0xe53935,
      legs: 0x5b3a29,
      dogLegs: 0x1e1d1d,
      pukerSkin: 0xcde836,
      pukerShirt: 0xff6ea9,
      pukerBow: 0xe53935,
      boomerHat: 0xaba08c,
      boomerShirt: 0x3d2a1f,
      boomerBlink: 0xe53935,
      skeletonBone: 0xe2d4b0,
      warlockSkin: 0x7a8a6e,
      warlockCloth: 0x271558,
    },
    world: {
      grass: 0x0b1d4a, // Dark space blue for the arena floor
      grassEdge: 0x1e3f7a, // Lighter rim so the map edge stays readable
      night: 0x141b36,
      canvas: 0x050b1c,
    },
    status: {
      hpGood: 0x22c55e,
      hpBad: 0xef4444,
      hpTrack: 0x182026,
      shield: 0x38bdf8,
    },
    resource: {
      wood: 0x1e6f42, // Lush canopy forest green (contrasts cleanly over the meadow grass)
      stone: 0x94a3b8,
    },
    accent: {
      gold: 0xfbbf24,
      day: 0xfde047,
      nightHud: 0x38bdf8,
    },
    fx: {
      slash: 0xffffff,
      fire: 0xf97316,
      fireEdge: 0xfde047,
      arrow: 0x60a5fa,
      spear: 0xe2e8f0,
      lightning: 0x93c5fd,
      lightningCore: 0xffffff,
      collect: 0xfef08a,
      puke: 0x6e7a32,
      deathSplash: 0x2ee86a,
      heal: 0x4ade80,
      fireballBall: 0xffd000,
      fireballFire: 0xff5a00,
      warlockBall: 0xd8b4fe,
      warlockFire: 0x6d28d9,
      cannonBall: 0x3f3f46,
    },
    minimap: {
      fill: 0x0b1d4a,
      border: 0x3b6cb5,
      you: 0xffffff,
      other: 0xf87171,
      tank: 0xf59e0b,
      castle: 0xfbbf24,
    },
    buildings: {
      ribbon: {
        yellow: 0xfaff6d,
        orange: 0xf3a316,
        green: 0x22c55e,
        blue: 0x2563eb,
        purple: 0x391b6c,
      },
    },
    ui: {
      bg: 0x1e1e2f,
      panel: 0x2b2d42,
      border: 0x4a4e69,
      text: 0xf8fafc,
      danger: 0xf43f5e,
      dangerStroke: 0x4c0519,
      dangerText: 0xfecdd3,
    },
} as const;

export function toCss(color: number): string {
  return `#${color.toString(16).padStart(6, "0")}`;
}

export function toRgba(color: number, alpha: number): string {
  const r = (color >> 16) & 0xff;
  const g = (color >> 8) & 0xff;
  const b = color & 0xff;
  return `rgba(${r}, ${g}, ${b}, ${Math.min(1, Math.max(0, alpha))})`;
}

/** Blend two 0xRRGGBB colors. `t` is the weight of `to`. */
export function mixRgb(from: number, to: number, t: number): number {
  const u = Math.min(1, Math.max(0, t));
  const mix = (shift: number): number => {
    const a = (from >> shift) & 0xff;
    const b = (to >> shift) & 0xff;
    return Math.round(a + (b - a) * u);
  };
  return (mix(16) << 16) | (mix(8) << 8) | mix(0);
}

export function applyPaletteToDocument(): void {
  const root = document.documentElement.style;
  const vars: Record<string, number> = {
    "--player-skin": PALETTE.player.skin,
    "--zombie-skin": PALETTE.zombie.skin,
    "--zombie-shirt": PALETTE.zombie.shirt,
    "--zombie-tank-shirt": PALETTE.zombie.tankShirt,
    "--legs": PALETTE.player.legs,
    "--grass": PALETTE.world.grass,
    "--canvas": PALETTE.world.canvas,
    "--hp-good": PALETTE.status.hpGood,
    "--hp-bad": PALETTE.status.hpBad,
    "--hp-track": PALETTE.status.hpTrack,
    "--shield": PALETTE.status.shield,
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
  const ui = GAME_CONFIG.UI;
  root.setProperty("--ui-notify", toCss(ui.notifyEdge));
  root.setProperty("--ui-notify-glow", toRgba(ui.notifyGlow, ui.notifyGlowAlpha));
  root.setProperty("--ui-action-fill", toRgba(ui.actionFill, ui.actionFillAlpha));
  root.setProperty("--ui-action-edge", toCss(ui.actionEdge));
  const ranking = GAME_CONFIG.RANKING;
  root.setProperty("--ranking-font-size", `${ranking.fontSizeRem}rem`);
  root.setProperty("--ranking-title-font-size", `${ranking.titleFontSizeRem}rem`);
  root.setProperty("--ranking-color", toCss(ranking.color));
  root.setProperty("--ranking-self-color", toCss(ranking.selfColor));
  root.setProperty("--ranking-bg", toRgba(ranking.background, ranking.backgroundAlpha));
}
