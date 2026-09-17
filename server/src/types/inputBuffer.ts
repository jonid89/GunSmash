import type { BuildIntent, SellIntent, UpgradeIntent } from "@zombs/shared";

export type StoredInput = {
  seq: number;
  moveX: number;
  moveY: number;
  aim: number;
  isShooting: boolean;
  isHarvesting: boolean;
  isMelee: boolean;
  buildIntent?: BuildIntent;
  sellIntent?: SellIntent;
  upgradeIntent?: UpgradeIntent;
};
