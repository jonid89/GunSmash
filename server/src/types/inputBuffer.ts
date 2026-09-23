import type { BuildIntent, SellIntent, UpgradeIntent } from "@zombs/shared";

export type StoredInput = {
  seq: number;
  moveX: number;
  moveY: number;
  aim: number;
  isShooting: boolean;
  isHarvesting: boolean;
  isMelee: boolean;
  weapon: "axe" | "bow" | "sword" | "mace" | "fireball" | "spear" | "staff";
  buildIntent?: BuildIntent;
  sellIntent?: SellIntent;
  upgradeIntent?: UpgradeIntent;
};
