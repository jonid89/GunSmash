import type { AuthenticatePayload } from "@zombs/shared";
import type { GameState } from "../state/GameState.js";

export function applyAuthenticate(state: GameState, sessionId: string, payload: unknown): boolean {
  const player = state.players.get(sessionId);
  const token = parseAuthToken(payload);
  if (!player || !token || !verifyAuthToken(token)) {
    return false;
  }
  player.isAuthenticated = true;
  return true;
}

/** Mock IdP verification. Replace with Firebase/Supabase token checks later. */
export function verifyAuthToken(token: string): boolean {
  const trimmed = token.trim();
  return trimmed.length > 0 && trimmed !== "invalid";
}

function parseAuthToken(payload: unknown): string | undefined {
  if (typeof payload !== "object" || payload === null) {
    return undefined;
  }
  const token = (payload as AuthenticatePayload).token;
  if (typeof token !== "string") {
    return undefined;
  }
  const trimmed = token.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}
