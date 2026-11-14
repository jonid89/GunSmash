import {
  QUEST_CLAIMED_FIELD,
  isQuestId,
  questDef,
  questTierAt,
  type ClaimQuestPayload,
  type QuestId,
} from "@nomadfort/shared";
import type { GameState } from "../state/GameState.js";
import type { Player } from "../state/Player.js";
import { clerkUserIdFor, markSignupBonusClaimed } from "./auth.js";
import { connectedPartySize, ensureParty } from "./partyQuests.js";
import { queueSaveAccountProgress } from "./progressPersist.js";

const UINT32_MAX = 0xffffffff;

type QuestProgressField = (typeof QUEST_CLAIMED_FIELD)[QuestId];

export async function applyQuestClaim(state: GameState, sessionId: string, payload: unknown): Promise<void> {
  const player = state.players.get(sessionId);
  if (!player) {
    return;
  }
  const quest = parseQuestId(payload);
  if (!quest) {
    return;
  }
  const claimed = claimedCount(player, quest);
  const tier = questTierAt(quest, claimed);
  if (!tier) {
    return;
  }
  if (questStat(player, quest) < tier.requirement) {
    return;
  }
  if (quest === "signup_bonus") {
    const saved = await markSignupBonusClaimed(sessionId, player);
    if (!saved) {
      return;
    }
  }
  const gems = Number.isFinite(player.gems) ? player.gems : 0;
  player.gems = Math.min(UINT32_MAX, gems + (Number.isFinite(tier.gems) ? tier.gems : 0));
  setClaimedCount(player, quest, claimed + 1);
  queueSaveAccountProgress(player, clerkUserIdFor(sessionId));
}

export function addLifetime(
  player: Player,
  amount: number,
  field:
    | "lifetimeZombiesKilled"
    | "lifetimeWoodGathered"
    | "lifetimeStoneGathered"
    | "lifetimeTowersBuilt"
    | "lifetimeTowersUpgraded"
    | "lifetimeBossesKilled",
): void {
  if (amount <= 0) {
    return;
  }
  player[field] = Math.min(UINT32_MAX, (player[field] ?? 0) + amount);
}

export function syncMaxWaveReached(state: GameState, only?: { id: string; waveIndex?: number; maxWaveReached?: number }): void {
  const parties = only ? [only] : [...state.parties.values()];
  for (const party of parties) {
    const wave = party.waveIndex || 1;
    if ((party.maxWaveReached ?? 0) < wave && connectedPartySize(state, party.id) >= 2) {
      party.maxWaveReached = wave;
    }
    for (const player of state.players.values()) {
      if ((player.partyId || player.id) !== party.id) {
        continue;
      }
      if ((player.maxWaveReached ?? 0) < wave) {
        player.maxWaveReached = wave;
      }
    }
  }
}

export function syncPlayTimeSeconds(state: GameState, joinedAt: Map<string, number>, now = Date.now()): void {
  for (const [sessionId, player] of state.players) {
    const start = joinedAt.get(sessionId);
    if (start === undefined) {
      continue;
    }
    const seconds = Math.min(UINT32_MAX, Math.max(0, Math.floor((now - start) / 1000)));
    if (player.playTimeSeconds !== seconds) {
      player.playTimeSeconds = seconds;
    }
  }
}

export function questStat(player: Player, quest: QuestId): number {
  const stat = questDef(quest).stat;
  return player[stat] ?? 0;
}

function claimedCount(player: Player, quest: QuestId): number {
  return player[QUEST_CLAIMED_FIELD[quest]] ?? 0;
}

function setClaimedCount(player: Player, quest: QuestId, value: number): void {
  const field: QuestProgressField = QUEST_CLAIMED_FIELD[quest];
  player[field] = Math.min(255, value);
}

function parseQuestId(payload: unknown): QuestId | undefined {
  if (typeof payload === "string") {
    return namedQuest(payload);
  }
  if (typeof payload !== "object" || payload === null) {
    return undefined;
  }
  const raw = payload as ClaimQuestPayload;
  if (typeof raw.quest !== "string") {
    return undefined;
  }
  return namedQuest(raw.quest);
}

function namedQuest(value: string): QuestId | undefined {
  const id = value.trim().toLowerCase();
  return isQuestId(id) ? id : undefined;
}
