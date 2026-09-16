import type { BuildIntent } from "@zombs/shared";

export type StoredInput = {
  seq: number;
  moveX: number;
  moveY: number;
  aim: number;
  isShooting: boolean;
  isHarvesting: boolean;
  buildIntent?: BuildIntent;
};
