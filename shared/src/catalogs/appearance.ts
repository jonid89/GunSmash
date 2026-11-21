import { GAME_CONFIG } from "../GameConfig.js";

export type SkinColorId = string;
export type ShirtColorId = string;
export type AppearanceSlot = "skin" | "shirt";
export type ArmorStyleId =
  | "none"
  | "leather"
  | "basicTunic"
  | "basicTunicBlue"
  | "basicMetal"
  | "basicGold";

export const DEFAULT_SKIN_COLOR = "0";
export const DEFAULT_SHIRT_COLOR = "0";
export const DEFAULT_BODY_ARMOR: ArmorStyleId = "none";
export const DEFAULT_HELMET_ARMOR: ArmorStyleId = "none";
export const ARMOR_LEATHER: ArmorStyleId = "leather";
export const ARMOR_STYLES: readonly ArmorStyleId[] = [
  "none",
  "leather",
  "basicTunic",
  "basicTunicBlue",
  "basicMetal",
  "basicGold",
];

export function isSkinColorId(value: string): value is SkinColorId {
  return colorIndex(value, skinPalette().length) !== undefined;
}

export function isShirtColorId(value: string): value is ShirtColorId {
  return colorIndex(value, shirtPalette().length) !== undefined;
}

export function listSkinColors(): SkinColorId[] {
  return colorIds(skinPalette().length);
}

export function listShirtColors(): ShirtColorId[] {
  return colorIds(shirtPalette().length);
}

export function listFreeSkinColors(): SkinColorId[] {
  return colorIds(GAME_CONFIG.APPEARANCE.skin.free.length);
}

export function listPremiumSkinColors(): SkinColorId[] {
  return premiumIds(GAME_CONFIG.APPEARANCE.skin.free.length, GAME_CONFIG.APPEARANCE.skin.premium.length);
}

export function listFreeShirtColors(): ShirtColorId[] {
  return colorIds(GAME_CONFIG.APPEARANCE.shirt.free.length);
}

export function listPremiumShirtColors(): ShirtColorId[] {
  return premiumIds(GAME_CONFIG.APPEARANCE.shirt.free.length, GAME_CONFIG.APPEARANCE.shirt.premium.length);
}

export function isPremiumSkinColor(id: string | undefined): boolean {
  const index = colorIndex(id, skinPalette().length);
  return index !== undefined && index >= GAME_CONFIG.APPEARANCE.skin.free.length;
}

export function isPremiumShirtColor(id: string | undefined): boolean {
  const index = colorIndex(id, shirtPalette().length);
  return index !== undefined && index >= GAME_CONFIG.APPEARANCE.shirt.free.length;
}

export function isPremiumLooksChoice(slot: AppearanceSlot, id: string): boolean {
  return slot === "skin" ? isPremiumSkinColor(id) : isPremiumShirtColor(id);
}

export function skinTint(id: string | undefined): number {
  const palette = skinPalette();
  const index = colorIndex(id, palette.length) ?? 0;
  return palette[index] ?? palette[0] ?? 0xffdfba;
}

export function shirtTint(id: string | undefined): number {
  const palette = shirtPalette();
  const index = colorIndex(id, palette.length) ?? 0;
  return palette[index] ?? palette[0] ?? 0x60594d;
}

export function armorTint(id: string | undefined): number {
  if (id === "basicTunic") {
    return GAME_CONFIG.APPEARANCE.armor.tunicGrey;
  }
  if (id === "basicTunicBlue") {
    return GAME_CONFIG.APPEARANCE.armor.tunicBlue;
  }
  return 0xffffff;
}

export function isTunicArmor(id: string | undefined): boolean {
  return id === "basicTunic" || id === "basicTunicBlue";
}

export function isPremiumArmorStyle(id: string | undefined): boolean {
  return id === "basicMetal" || id === "basicTunicBlue" || id === "basicGold";
}

export function isGemArmorStyle(id: string | undefined): boolean {
  return id === "basicGold";
}

export function isArmorStyleId(value: string): value is ArmorStyleId {
  return ARMOR_STYLES.includes(value as ArmorStyleId);
}

export function listArmorStyles(): ArmorStyleId[] {
  return [...ARMOR_STYLES];
}

export function bodyArmorFrame(id: string | undefined): string | undefined {
  if (id === "leather") {
    return "armor_leather_body.png";
  }
  if (id === "basicMetal") {
    return "armor_basicMetal_body.png";
  }
  if (id === "basicGold") {
    return "armor_basicGold_body.png";
  }
  if (isTunicArmor(id)) {
    return "armor_basicTunic_body.png";
  }
  return undefined;
}

export function helmetArmorFrame(id: string | undefined): string | undefined {
  if (id === "leather") {
    return "armor_leather_helmet.png";
  }
  if (id === "basicMetal") {
    return "armor_basicMetal_helmet.png";
  }
  if (id === "basicGold") {
    return "armor_basicGold_helmet.png";
  }
  if (isTunicArmor(id)) {
    return "armor_basicTunic_head.png";
  }
  return undefined;
}

function skinPalette(): readonly number[] {
  return [...GAME_CONFIG.APPEARANCE.skin.free, ...GAME_CONFIG.APPEARANCE.skin.premium];
}

function shirtPalette(): readonly number[] {
  return [...GAME_CONFIG.APPEARANCE.shirt.free, ...GAME_CONFIG.APPEARANCE.shirt.premium];
}

function colorIds(length: number): string[] {
  return Array.from({ length }, (_, index) => String(index));
}

function premiumIds(freeCount: number, premiumCount: number): string[] {
  return Array.from({ length: premiumCount }, (_, index) => String(freeCount + index));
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
