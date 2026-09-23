import type { BuildIntent, SellIntent, UpgradeIntent } from "@zombs/shared";

export type StoredInput = {
  seq: number;
  moveX: number;
  moveY: number;
  aim: number;
  isShooting: boolean;
  isHarvesting: boolean;
  isMelee: boolean;
  weapon: "axe" | "bow" | "sword" | "mace" | "bomb";
  buildIntent?: BuildIntent;
  sellIntent?: SellIntent;
  upgradeIntent?: UpgradeIntent;
};
