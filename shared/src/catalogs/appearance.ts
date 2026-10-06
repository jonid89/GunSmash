import { GAME_CONFIG } from "../GameConfig.js";

export type SkinColorId = string;
export type ShirtColorId = string;

export const DEFAULT_SKIN_COLOR = "0";
export const DEFAULT_SHIRT_COLOR = "0";

export function isSkinColorId(value: string): value is SkinColorId {
  return colorIndex(value, GAME_CONFIG.APPEARANCE.skin.length) !== undefined;
}

export function isShirtColorId(value: string): value is ShirtColorId {
  return colorIndex(value, GAME_CONFIG.APPEARANCE.shirt.length) !== undefined;
}

export function listSkinColors(): SkinColorId[] {
  return colorIds(GAME_CONFIG.APPEARANCE.skin.length);
}

export function listShirtColors(): ShirtColorId[] {
  return colorIds(GAME_CONFIG.APPEARANCE.shirt.length);
}

export function skinTint(id: string | undefined): number {
  const index = colorIndex(id, GAME_CONFIG.APPEARANCE.skin.length) ?? 0;
  return GAME_CONFIG.APPEARANCE.skin[index] ?? GAME_CONFIG.APPEARANCE.skin[0];
}

export function shirtTint(id: string | undefined): number {
  const index = colorIndex(id, GAME_CONFIG.APPEARANCE.shirt.length) ?? 0;
  return GAME_CONFIG.APPEARANCE.shirt[index] ?? GAME_CONFIG.APPEARANCE.shirt[0];
}

function colorIds(length: number): string[] {
  return Array.from({ length }, (_, index) => String(index));
}

function colorIndex(value: string | undefined, length: number): number | undefined {
  if (value === undefined || value === "") {
    return undefined;
  }
  const index = Number(value);
  if (!Number.isInteger(index) || index < 0 || index >= length) {
    return undefined;
  }
  return index;
}
