import { isBuildingType, isWeaponType, type BuildIntent, type PlayerInput, type SellIntent, type UpgradeIntent } from "@gunsmash/shared";
import type { StoredInput } from "../types/inputBuffer.js";

export function parsePlayerInput(message: unknown): StoredInput | undefined {
  if (typeof message !== "object" || message === null) {
    return undefined;
  }
  const raw = message as PlayerInput;
  if (typeof raw.seq !== "number" || !Number.isFinite(raw.seq) || raw.seq < 0) {
    return undefined;
  }
  if (typeof raw.moveX !== "number" || typeof raw.moveY !== "number") {
    return undefined;
  }
  if (!Number.isFinite(raw.moveX) || !Number.isFinite(raw.moveY)) {
    return undefined;
  }
  if (typeof raw.aim !== "number" || !Number.isFinite(raw.aim)) {
    return undefined;
  }

  const { x, y } = clampUnit(raw.moveX, raw.moveY);
  const stored: StoredInput = {
    seq: raw.seq >>> 0,
    moveX: x,
    moveY: y,
    aim: raw.aim,
    isShooting: raw.isShooting === true,
    isHarvesting: raw.isHarvesting === true,
    isMelee: raw.isMelee === true,
    isUsingPotion: raw.isUsingPotion === true,
    weapon: isWeaponType(raw.weapon) ? raw.weapon : "automaticRifle",
  };
  const intent = parseBuildIntent(raw.buildIntent);
  if (intent) {
    stored.buildIntent = intent;
  }
  const sell = parseSellIntent(raw.sellIntent);
  if (sell) {
    stored.sellIntent = sell;
  }
  const upgrade = parseGridIntent(raw.upgradeIntent);
  if (upgrade) {
    stored.upgradeIntent = upgrade;
  }
  return stored;
}

function parseBuildIntent(value: unknown): BuildIntent | undefined {
  if (typeof value !== "object" || value === null) {
    return undefined;
  }
  const raw = value as BuildIntent;
  if (typeof raw.type !== "string" || !isBuildingType(raw.type)) {
    return undefined;
  }
  if (typeof raw.x !== "number" || typeof raw.y !== "number") {
    return undefined;
  }
  if (!Number.isFinite(raw.x) || !Number.isFinite(raw.y)) {
    return undefined;
  }
  return { type: raw.type, x: raw.x, y: raw.y };
}

function parseSellIntent(value: unknown): SellIntent | undefined {
  return parseGridIntent(value);
}

function parseGridIntent(value: unknown): UpgradeIntent | undefined {
  if (typeof value !== "object" || value === null) {
    return undefined;
  }
  const raw = value as SellIntent;
  if (typeof raw.x !== "number" || typeof raw.y !== "number") {
    return undefined;
  }
  if (!Number.isFinite(raw.x) || !Number.isFinite(raw.y)) {
    return undefined;
  }
  return { x: raw.x, y: raw.y };
}

function clampUnit(moveX: number, moveY: number): { x: number; y: number } {
  const length = Math.hypot(moveX, moveY);
  if (length <= 1) {
    return { x: moveX, y: moveY };
  }
  return { x: moveX / length, y: moveY / length };
}
