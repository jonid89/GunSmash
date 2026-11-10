import { GAME_CONFIG } from "../GameConfig.js";

export type ShopItemId = keyof typeof GAME_CONFIG.SHOP;

type ShopListing = {
  gold?: number;
  gems?: number;
  minStash?: number;
  maxHp?: number;
  grants?: { wood?: number; stone?: number; gold?: number };
  comingSoon?: boolean;
};

export function isShopItemId(value: string): value is ShopItemId {
  return Object.hasOwn(GAME_CONFIG.SHOP, value);
}

export function shopListing(item: ShopItemId): ShopListing {
  return GAME_CONFIG.SHOP[item] as ShopListing;
}

export function shopGoldCost(item: ShopItemId): number {
  return shopListing(item).gold ?? 0;
}

export function shopGemsCost(item: ShopItemId): number {
  return shopListing(item).gems ?? 0;
}

export function shopGrants(item: ShopItemId): { wood: number; stone: number; gold: number } {
  const grants = shopListing(item).grants;
  return {
    wood: grants?.wood ?? 0,
    stone: grants?.stone ?? 0,
    gold: grants?.gold ?? 0,
  };
}

export function shopItemComingSoon(item: string): boolean {
  return isShopItemId(item) && shopListing(item).comingSoon === true;
}

export function shopUnlockMinStash(item: ShopItemId): number {
  const listed = shopListing(item).minStash;
  if (typeof listed === "number") {
    return listed;
  }
  if (item in GAME_CONFIG.WEAPON_UPGRADES.gems) {
    return GAME_CONFIG.WEAPON_UPGRADES.minStashLevel;
  }
  return 0;
}
