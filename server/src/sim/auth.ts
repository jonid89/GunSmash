import { verifyToken } from "@clerk/backend";
import type { AuthenticatePayload } from "@zombs/shared";
import type { GameState } from "../state/GameState.js";

export async function applyAuthenticate(
  state: GameState,
  sessionId: string,
  payload: unknown,
): Promise<boolean> {
  const player = state.players.get(sessionId);
  const token = parseAuthToken(payload);
  const secretKey = process.env.CLERK_SECRET_KEY?.trim();
  if (!player || !token || !secretKey) {
    return false;
  }
  try {
    await verifyToken(token, { secretKey });
  } catch {
    return false;
  }
  player.isAuthenticated = true;
  return true;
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
