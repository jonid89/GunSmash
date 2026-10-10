import {
  DEFAULT_SHIRT_COLOR,
  DEFAULT_SKIN_COLOR,
  isPremiumShirtColor,
  isPremiumSkinColor,
  isShirtColorId,
  isSkinColorId,
  type SetLooksPayload,
  type ShirtColorId,
  type SkinColorId,
} from "@zombs/shared";
import type { Player } from "../state/Player.js";
import type { GameState } from "../state/GameState.js";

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
    (next.shirt !== undefined && isPremiumShirtColor(next.shirt));
  if (wantsPremium && !player.isAuthenticated) {
    return "needs_login";
  }
  if (next.skin) {
    player.skinColor = next.skin;
  }
  if (next.shirt) {
    player.shirtColor = next.shirt;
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
}

function parseLooks(payload: unknown): { skin?: SkinColorId; shirt?: ShirtColorId } | undefined {
  if (typeof payload !== "object" || payload === null) {
    return undefined;
  }
  const raw = payload as SetLooksPayload;
  const out: { skin?: SkinColorId; shirt?: ShirtColorId } = {};
  if (typeof raw.skin === "string" && isSkinColorId(raw.skin.trim())) {
    out.skin = raw.skin.trim();
  }
  if (typeof raw.shirt === "string" && isShirtColorId(raw.shirt.trim())) {
    out.shirt = raw.shirt.trim();
  }
  if (!out.skin && !out.shirt) {
    return undefined;
  }
  return out;
}
