/** Player avatar tints. Sprites stay light/grayscale; Pixi multiplies these. First free color is the default. */
export const APPEARANCE = {
  skin: {
    free: [
      0x7eb6d4,
      0xce8b7e,
      0xdcba93,
      0x947036,
      0x4e3816,
    ],
    premium: [
      0x87bc6a,
      0xffc052,
      0x7a7b82,
      0x8d6eea,
      0xe5b3e9,
    ],
  },
  shirt: {
    free: [
      0x4c3b1e,
      0x2f9e44,
      0x1c7ed6,
      0xFCE917,
      0xce8b7e,
    ],
    premium: [
      0x5d39a1,
      0xbe4343,
      0xd98f0e,
      0x7eb6d4,
      0x7a7b82,
    ],
  },
  armor: {
    tunicGrey: 0x8b9098,
    tunicBlue: 0x1a365d,
  },
} as const;
