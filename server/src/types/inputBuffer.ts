import type { BuildIntent, SellIntent, UpgradeIntent } from "@gunsmash/shared";

export type StoredInput = {
  seq: number;
  moveX: number;
  moveY: number;
  aim: number;
  isShooting: boolean;
  isHarvesting: boolean;
  isMelee: boolean;
  isUsingPotion: boolean;
  weapon: "pickaxe" | "automaticRifle" | "beamSaber" | "hammer" | "bazooka" | "spear" | "sniper";
  buildIntent?: BuildIntent;
  sellIntent?: SellIntent;
  upgradeIntent?: UpgradeIntent;
};
