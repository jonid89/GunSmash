/** Player avatar tints. Sprites stay light/grayscale; Pixi multiplies these. First free color is the default. */
export const APPEARANCE = {
  skin: {
    free: [
      0xffdfba,
      0x795419,
      0x7eb6d4,
    ],
    premium: [
      0xefd36a,
      0xe08b7a,
      0xc4a3dc,
    ],
  },
  shirt: {
    free: [
      0x60594d,
      0x2f9e44,
      0x1c7ed6,
    ],
    premium: [
      0xeab308,
      0xc92a2a,
      0x7048e8,
    ],
  },
} as const;
