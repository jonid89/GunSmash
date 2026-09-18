import { GAME_CONFIG } from "../GameConfig.js";

export type ShopItemId = keyof typeof GAME_CONFIG.SHOP;

export function isShopItemId(value: string): value is ShopItemId {
  return Object.hasOwn(GAME_CONFIG.SHOP, value);
}
