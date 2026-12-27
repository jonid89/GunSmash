import {
  GAME_CONFIG,
  isShopItemId,
  isWeaponType,
  shopGemsCost,
  shopGoldCost,
  shopGrants,
  shopItemComingSoon,
  shopUnlockMinStash,
  type BuyItemPayload,
  type ShopItemId,
} from "@gunsmash/shared";
import type { GameState } from "../state/GameState.js";
import type { Player } from "../state/Player.js";
import { clerkUserIdFor } from "./auth.js";
import { ownerCastleLevel } from "./buildings.js";
import { equipStarterArmor } from "./looks.js";
import { queueSaveAccountProgress } from "./progressPersist.js";

const UINT32_MAX = 0xffffffff;
const SHOP_COOLDOWN_MS = 700;
const lastShopAt = new Map<string, number>();

export function consumeShopCooldown(sessionId: string): boolean {
  const now = Date.now();
  if (now - (lastShopAt.get(sessionId) ?? 0) < SHOP_COOLDOWN_MS) {
    return false;
  }
  lastShopAt.set(sessionId, now);
  return true;
}

export function forgetShopCooldown(sessionId: string): void {
  lastShopAt.delete(sessionId);
}

export function applyShopPurchase(state: GameState, sessionId: string, payload: unknown): void {
  const player = state.players.get(sessionId);
  if (!player || !consumeShopCooldown(sessionId)) {
    return;
  }
  const item = parseShopItem(payload);
  if (!item || !canAfford(player, item) || !canReceive(player, item)) {
    return;
  }
  if (isWeaponType(item) && ownerCastleLevel(state, sessionId) < shopUnlockMinStash(item)) {
    return;
  }
  charge(player, item);
  applyItem(player, item);
  queueSaveAccountProgress(player, clerkUserIdFor(sessionId));
}

function canAfford(player: Player, item: ShopItemId): boolean {
  return player.gold >= shopGoldCost(item) && player.gems >= shopGemsCost(item);
}

function canReceive(player: Player, item: ShopItemId): boolean {
  if (shopItemComingSoon(item)) {
    return false;
  }
  if (item === "automaticRifle") {
    return !player.bowUnlocked;
  }
  if (item === "beamSaber") {
    return !player.swordUnlocked;
  }
  if (item === "hammer") {
    return !player.hammerUnlocked;
  }
  if (item === "bazooka") {
    return !player.fireballUnlocked;
  }
  if (item === "spear") {
    return !player.spearUnlocked;
  }
  if (item === "sniper") {
    return !player.staffUnlocked;
  }
  if (item === "armor") {
    return !player.armorUnlocked;
  }
  if (item === "goldarmor") {
    return player.isAuthenticated && player.armorUnlocked && !player.goldArmorUnlocked;
  }
  if (item === "potion") {
    return player.potions < GAME_CONFIG.ITEMS.potion.maxStack;
  }
  return true;
}

function charge(player: Player, item: ShopItemId): void {
  player.gold -= shopGoldCost(item);
  player.gems -= shopGemsCost(item);
}

function applyItem(player: Player, item: ShopItemId): void {
  if (item === "automaticRifle") {
    player.bowUnlocked = true;
    return;
  }
  if (item === "beamSaber") {
    player.swordUnlocked = true;
    return;
  }
  if (item === "hammer") {
    player.hammerUnlocked = true;
    return;
  }
  if (item === "bazooka") {
    player.fireballUnlocked = true;
    return;
  }
  if (item === "spear") {
    player.spearUnlocked = true;
    return;
  }
  if (item === "sniper") {
    player.staffUnlocked = true;
    return;
  }
  if (item === "armor") {
    const boost = GAME_CONFIG.SHOP.armor.maxHp;
    player.armorUnlocked = true;
    player.maxHp = Math.min(65535, (player.maxHp || GAME_CONFIG.PLAYER.MAX_HP) + boost);
    player.hp = Math.min(player.maxHp, player.hp + boost);
    equipStarterArmor(player);
    return;
  }
  if (item === "goldarmor") {
    player.goldArmorUnlocked = true;
    return;
  }
  if (item === "potion") {
    const maxStack = GAME_CONFIG.ITEMS.potion.maxStack;
    player.potions = Math.min(maxStack, player.potions + 1);
    return;
  }
  const grants = shopGrants(item);
  player.wood = addUint32(player.wood, grants.wood);
  player.stone = addUint32(player.stone, grants.stone);
  player.gold = addUint32(player.gold, grants.gold);
}

function addUint32(current: number, amount: number): number {
  return Math.min(UINT32_MAX, current + amount);
}

function parseShopItem(payload: unknown): ShopItemId | undefined {
  if (typeof payload === "string") {
    return namedItem(payload);
  }
  if (typeof payload !== "object" || payload === null) {
    return undefined;
  }
  const raw = payload as BuyItemPayload;
  if (typeof raw.item !== "string") {
    return undefined;
  }
  return namedItem(raw.item);
}

function namedItem(value: string): ShopItemId | undefined {
  const id = value.trim();
  if (isShopItemId(id)) {
    return id;
  }
  const lower = id.toLowerCase();
  return isShopItemId(lower) ? lower : undefined;
}
