import { createClerkClient, verifyToken, type ClerkClient } from "@clerk/backend";
import type { AuthenticatePayload } from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import type { Player } from "../state/Player.js";
import { stripPremiumLooks } from "./looks.js";
import { restorePartyQuestClaims } from "./partyQuestRoster.js";

const clerkUserIds = new Map<string, string>();
let clerkClient: ClerkClient | undefined;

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
  const keyKind = secretKey.startsWith("sk_live_")
    ? "sk_live"
    : secretKey.startsWith("sk_test_")
      ? "sk_test"
      : "sk_unknown";
  console.log("auth, verify start", sessionId, keyKind, "tokenChars", token.length);
  try {
    const claims = await verifyToken(token, { secretKey });
    const userId = typeof claims.sub === "string" ? claims.sub : "";
    if (!userId) {
      clearAuthentication(player, sessionId, "verify missing sub");
      return false;
    }
    clerkUserIds.set(sessionId, userId);
    player.isAuthenticated = true;
    player.signupBonusReady = 1;
    restorePartyQuestClaims(player, userId);
    await syncSignupBonusFromClerk(player, userId);
    console.log("auth, ok", sessionId, "sub", userId, "azp", claims.azp ?? "none");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const stack = error instanceof Error ? error.stack : undefined;
    console.warn("auth, verify fail", sessionId, keyKind, message, stack ?? "");
    clearAuthentication(player, sessionId, `verify ${message}`);
    return false;
  }
  return true;
}

export function clerkUserIdFor(sessionId: string): string | undefined {
  return clerkUserIds.get(sessionId);
}

export function forgetClerkUser(sessionId: string): void {
  clerkUserIds.delete(sessionId);
}

export async function markSignupBonusClaimed(sessionId: string, player: Player): Promise<boolean> {
  const userId = clerkUserIds.get(sessionId);
  const client = getClerkClient();
  if (!userId || !client) {
    console.warn("quest, signup bonus fail, no clerk user", sessionId);
    return false;
  }
  try {
    const user = await client.users.getUser(userId);
    if (user.privateMetadata.claimedSignupBonus === true) {
      player.questSignupBonus = 1;
      console.log("quest, signup bonus already claimed", sessionId);
      return false;
    }
    await client.users.updateUserMetadata(userId, {
      privateMetadata: { claimedSignupBonus: true },
    });
    console.log("quest, signup bonus saved", sessionId);
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn("quest, signup bonus fail", sessionId, message);
    return false;
  }
}

function getClerkClient(): ClerkClient | undefined {
  const secretKey = process.env.CLERK_SECRET_KEY?.trim();
  if (!secretKey) {
    return undefined;
  }
  if (!clerkClient) {
    clerkClient = createClerkClient({ secretKey });
  }
  return clerkClient;
}

async function syncSignupBonusFromClerk(player: Player, userId: string): Promise<void> {
  const client = getClerkClient();
  if (!client) {
    return;
  }
  try {
    const user = await client.users.getUser(userId);
    if (user.privateMetadata.claimedSignupBonus === true) {
      player.questSignupBonus = 1;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn("auth, signup bonus sync fail", userId, message);
  }
}

function clearAuthentication(player: Player, sessionId: string, reason: string): void {
  clerkUserIds.delete(sessionId);
  player.isAuthenticated = false;
  player.signupBonusReady = 0;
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
