export const WeaponType = {
  COLLECT: "collect",
  SHOOT: "shoot",
  SWORD: "sword",
} as const;

export type WeaponType = (typeof WeaponType)[keyof typeof WeaponType];
