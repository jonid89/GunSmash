export const WeaponType = {
  COLLECT: "collect",
  SHOOT: "shoot",
  SWORD: "sword",
} as const;

export type WeaponType = (typeof WeaponType)[keyof typeof WeaponType];

export const SWORD_RANGE = 80;
export const SWORD_DAMAGE = 20;
export const SWORD_COOLDOWN = 400;
export const SWORD_CONE_HALF = Math.PI / 4;
export const SWORD_UNLOCK_KILLS = 10;
