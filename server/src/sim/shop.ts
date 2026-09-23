import { GAME_CONFIG, isShopItemId, type BuyItemPayload } from "@zombs/shared";
import type { GameState } from "../state/GameState.js";

export function applyShopPurchase(state: GameState, sessionId: string, payload: unknown): void {
  const player = state.players.get(sessionId);
  if (!player) {
    return;
  }
  const item = parseShopItem(payload);
  if (!item) {
    return;
  }
  const listing = GAME_CONFIG.SHOP[item];
  if (player.gold < listing.gold) {
    return;
  }

  if (item === "bow") {
    if (player.bowUnlocked) {
      return;
    }
    player.gold -= listing.gold;
    player.bowUnlocked = true;
    return;
  }

  if (item === "sword") {
    if (player.swordUnlocked) {
      return;
    }
    player.gold -= listing.gold;
    player.swordUnlocked = true;
    return;
  }

  if (item === "mace") {
    if (player.maceUnlocked) {
      return;
    }
    player.gold -= listing.gold;
    player.maceUnlocked = true;
    return;
  }

  if (item === "bomb") {
    if (player.bombUnlocked) {
      return;
    }
    player.gold -= listing.gold;
    player.bombUnlocked = true;
    return;
  }

  if (item === "armor") {
    if (player.armorUnlocked) {
      return;
    }
    const boost = GAME_CONFIG.SHOP.armor.maxHp;
    player.gold -= listing.gold;
    player.armorUnlocked = true;
    player.maxHp = Math.min(65535, (player.maxHp || GAME_CONFIG.PLAYER.MAX_HP) + boost);
    player.hp = Math.min(player.maxHp, player.hp + boost);
  }
}

function parseShopItem(payload: unknown): ReturnType<typeof namedItem> {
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

function namedItem(value: string) {
  const id = value.trim().toLowerCase();
  return isShopItemId(id) ? id : undefined;
}
