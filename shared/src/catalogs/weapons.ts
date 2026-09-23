import { GAME_CONFIG } from "../GameConfig.js";

export const WeaponType = {
  AXE: "axe",
  BOW: "bow",
  SWORD: "sword",
  MACE: "mace",
  BOMB: "bomb",
} as const;

export type WeaponType = (typeof WeaponType)[keyof typeof WeaponType];

export function isWeaponType(value: string): value is WeaponType {
  return Object.hasOwn(GAME_CONFIG.WEAPONS, value);
}

export function weaponDef(type: WeaponType) {
  return GAME_CONFIG.WEAPONS[type];
}

export function weaponVisualId(type: WeaponType): string {
  return GAME_CONFIG.WEAPONS[type].visualId;
}
