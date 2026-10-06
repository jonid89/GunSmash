import {
  isShirtColorId,
  isSkinColorId,
  type SetLooksPayload,
  type ShirtColorId,
  type SkinColorId,
} from "@zombs/shared";
import type { GameState } from "../state/GameState.js";

export function applyLooks(state: GameState, sessionId: string, payload: unknown): void {
  const player = state.players.get(sessionId);
  if (!player) {
    return;
  }
  const next = parseLooks(payload);
  if (!next) {
    return;
  }
  if (next.skin) {
    player.skinColor = next.skin;
  }
  if (next.shirt) {
    player.shirtColor = next.shirt;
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
