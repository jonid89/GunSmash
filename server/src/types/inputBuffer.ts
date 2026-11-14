import type { BuildIntent, SellIntent, UpgradeIntent } from "@nomadfort/shared";

export type StoredInput = {
  seq: number;
  moveX: number;
  moveY: number;
  aim: number;
  isShooting: boolean;
  isHarvesting: boolean;
  isMelee: boolean;
  isUsingPotion: boolean;
  weapon: "pickaxe" | "bow" | "sword" | "hammer" | "fireball" | "spear" | "staff";
  buildIntent?: BuildIntent;
  sellIntent?: SellIntent;
  upgradeIntent?: UpgradeIntent;
};
