import {
  ARMOR_LEATHER,
  DEFAULT_BODY_ARMOR,
  DEFAULT_HELMET_ARMOR,
  DEFAULT_SHIRT_COLOR,
  DEFAULT_SKIN_COLOR,
  isArmorStyleId,
  isGemArmorStyle,
  isPremiumArmorStyle,
  isPremiumShirtColor,
  isPremiumSkinColor,
  isShirtColorId,
  isSkinColorId,
  type ArmorStyleId,
  type SetLooksPayload,
  type ShirtColorId,
  type SkinColorId,
} from "@nomadfort/shared";
import type { Player } from "../state/Player.js";
import type { GameState } from "../state/GameState.js";
import { clerkUserIdFor } from "./auth.js";
import { queueSaveAccountProgress } from "./progressPersist.js";

export type LooksApplyResult = "applied" | "needs_login" | "ignored";

export function applyLooks(state: GameState, sessionId: string, payload: unknown): LooksApplyResult {
  const player = state.players.get(sessionId);
  if (!player) {
    return "ignored";
  }
  const next = parseLooks(payload);
  if (!next) {
    return "ignored";
  }
  const wantsPremium =
    (next.skin !== undefined && isPremiumSkinColor(next.skin)) ||
    (next.shirt !== undefined && isPremiumShirtColor(next.shirt)) ||
    isPremiumArmorStyle(next.helmet) ||
    isPremiumArmorStyle(next.body);
  if (wantsPremium && !player.isAuthenticated) {
    return "needs_login";
  }
  const armorLocked = !player.armorUnlocked;
  if (armorLocked && !next.skin && !next.shirt) {
    return "ignored";
  }
  if (next.skin) {
    player.skinColor = next.skin;
  }
  if (next.shirt) {
    player.shirtColor = next.shirt;
  }
  if (!armorLocked && next.helmet !== undefined && canWearArmor(player, next.helmet)) {
    player.helmetArmor = next.helmet;
  }
  if (!armorLocked && next.body !== undefined && canWearArmor(player, next.body)) {
    player.bodyArmor = next.body;
  }
  if (!armorLocked && (next.helmet !== undefined || next.body !== undefined)) {
    queueSaveAccountProgress(player, clerkUserIdFor(sessionId));
  }
  return "applied";
}

export function stripPremiumLooks(player: Player): void {
  if (isPremiumSkinColor(player.skinColor)) {
    player.skinColor = DEFAULT_SKIN_COLOR;
  }
  if (isPremiumShirtColor(player.shirtColor)) {
    player.shirtColor = DEFAULT_SHIRT_COLOR;
  }
  if (isPremiumArmorStyle(player.helmetArmor)) {
    player.helmetArmor = player.armorUnlocked ? ARMOR_LEATHER : DEFAULT_HELMET_ARMOR;
  }
  if (isPremiumArmorStyle(player.bodyArmor)) {
    player.bodyArmor = player.armorUnlocked ? ARMOR_LEATHER : DEFAULT_BODY_ARMOR;
  }
}

export function equipStarterArmor(player: Player): void {
  player.bodyArmor = ARMOR_LEATHER;
  player.helmetArmor = ARMOR_LEATHER;
}

function canWearArmor(player: Player, id: ArmorStyleId): boolean {
  if (isGemArmorStyle(id) && !player.goldArmorUnlocked) {
    return false;
  }
  return true;
}

function parseLooks(
  payload: unknown,
): { skin?: SkinColorId; shirt?: ShirtColorId; helmet?: ArmorStyleId; body?: ArmorStyleId } | undefined {
  if (typeof payload !== "object" || payload === null) {
    return undefined;
  }
  const raw = payload as SetLooksPayload;
  const out: { skin?: SkinColorId; shirt?: ShirtColorId; helmet?: ArmorStyleId; body?: ArmorStyleId } = {};
  if (typeof raw.skin === "string" && isSkinColorId(raw.skin.trim())) {
    out.skin = raw.skin.trim();
  }
  if (typeof raw.shirt === "string" && isShirtColorId(raw.shirt.trim())) {
    out.shirt = raw.shirt.trim();
  }
  const helmet = typeof raw.helmet === "string" ? raw.helmet.trim() : "";
  if (isArmorStyleId(helmet)) {
    out.helmet = helmet;
  }
  const body = typeof raw.body === "string" ? raw.body.trim() : "";
  if (isArmorStyleId(body)) {
    out.body = body;
  }
  if (!out.skin && !out.shirt && out.helmet === undefined && out.body === undefined) {
    return undefined;
  }
  return out;
}
