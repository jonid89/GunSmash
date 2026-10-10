import { verifyToken } from "@clerk/backend";
import type { AuthenticatePayload } from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import type { Player } from "../state/Player.js";
import { stripPremiumLooks } from "./looks.js";

export async function applyAuthenticate(
  state: GameState,
  sessionId: string,
  payload: unknown,
): Promise<boolean> {
  const player = state.players.get(sessionId);
  const token = parseAuthToken(payload);
  const secretKey = process.env.CLERK_SECRET_KEY?.trim();
  if (!player) {
    console.warn("auth, fail, no player", sessionId);
    return false;
  }
  if (!token) {
    clearAuthentication(player, sessionId, "signed out");
    return false;
  }
  if (!secretKey) {
    console.warn("auth, fail, missing CLERK_SECRET_KEY", sessionId);
    return false;
  }
  try {
    await verifyToken(token, { secretKey });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    clearAuthentication(player, sessionId, `verify ${message}`);
    return false;
  }
  player.isAuthenticated = true;
  console.log("auth, ok", sessionId);
  return true;
}

function clearAuthentication(player: Player, sessionId: string, reason: string): void {
  player.isAuthenticated = false;
  stripPremiumLooks(player);
  console.log("auth, cleared", sessionId, reason);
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
