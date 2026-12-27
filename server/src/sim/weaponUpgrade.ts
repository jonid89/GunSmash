import {
  isWeaponType,
  playerWeaponLevel,
  weaponMaxLevel,
  weaponUpgradeGemCost,
  weaponUpgradeMinStash,
  type UpgradeWeaponPayload,
  type WeaponType,
} from "@gunsmash/shared";
import type { GameState } from "../state/GameState.js";
import type { Player } from "../state/Player.js";
import { clerkUserIdFor } from "./auth.js";
import { ownerCastleLevel } from "./buildings.js";
import { queueSaveAccountProgress } from "./progressPersist.js";
import { consumeShopCooldown } from "./shop.js";

export function applyWeaponUpgrade(state: GameState, sessionId: string, payload: unknown): void {
  const player = state.players.get(sessionId);
  const weapon = parseWeapon(payload);
  if (!player || !weapon || !weaponOwned(player, weapon) || !consumeShopCooldown(sessionId)) {
    return;
  }
  const level = playerWeaponLevel(player, weapon);
  if (level >= weaponMaxLevel()) {
    return;
  }
  if (ownerCastleLevel(state, sessionId) < weaponUpgradeMinStash()) {
    return;
  }
  const cost = weaponUpgradeGemCost(weapon, level);
  if (player.gems < cost) {
    return;
  }
  player.gems -= cost;
  setWeaponLevel(player, weapon, level + 1);
  queueSaveAccountProgress(player, clerkUserIdFor(sessionId));
}

function weaponOwned(player: Player, weapon: WeaponType): boolean {
  if (weapon === "pickaxe") {
    return true;
  }
  if (weapon === "automaticRifle") {
    return player.bowUnlocked;
  }
  if (weapon === "beamSaber") {
    return player.swordUnlocked;
  }
  if (weapon === "hammer") {
    return player.hammerUnlocked;
  }
  if (weapon === "bazooka") {
    return player.fireballUnlocked;
  }
  if (weapon === "spear") {
    return player.spearUnlocked;
  }
  return false;
}

function setWeaponLevel(player: Player, weapon: WeaponType, level: number): void {
  if (weapon === "pickaxe") {
    player.pickaxeLevel = level;
    return;
  }
  if (weapon === "automaticRifle") {
    player.bowLevel = level;
    return;
  }
  if (weapon === "beamSaber") {
    player.swordLevel = level;
    return;
  }
  if (weapon === "hammer") {
    player.hammerLevel = level;
    return;
  }
  if (weapon === "bazooka") {
    player.fireballLevel = level;
    return;
  }
  if (weapon === "spear") {
    player.spearLevel = level;
    return;
  }
  player.staffLevel = level;
}

function parseWeapon(payload: unknown): WeaponType | undefined {
  if (typeof payload === "string") {
    return namedWeapon(payload);
  }
  if (typeof payload !== "object" || payload === null) {
    return undefined;
  }
  const raw = payload as UpgradeWeaponPayload;
  if (typeof raw.weapon !== "string") {
    return undefined;
  }
  return namedWeapon(raw.weapon);
}

function namedWeapon(value: string): WeaponType | undefined {
  const id = value.trim();
  if (isWeaponType(id)) {
    return id;
  }
  const lower = id.toLowerCase();
  return isWeaponType(lower) ? lower : undefined;
}
