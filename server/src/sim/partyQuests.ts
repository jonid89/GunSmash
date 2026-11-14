import {
  PARTY_QUEST_CLAIMED_FIELD,
  isPartyQuestId,
  partyQuestDef,
  partyQuestTierAt,
  type ClaimPartyQuestPayload,
  type PartyQuestId,
} from "@nomadfort/shared";
import type { GameState } from "../state/GameState.js";
import { Party } from "../state/Party.js";
import type { Player } from "../state/Player.js";
import { forgetPartyQuestRoster, rememberPartyQuestClaims } from "./partyQuestRoster.js";
import { queueSaveAccountProgress } from "./progressPersist.js";

const UINT32_MAX = 0xffffffff;

type PartyQuestClaimedField = (typeof PARTY_QUEST_CLAIMED_FIELD)[PartyQuestId];

export function ensureParty(state: GameState, partyId: string): Party | undefined {
  if (!partyId) {
    return undefined;
  }
  const existing = state.parties.get(partyId);
  if (existing) {
    return existing;
  }
  const party = new Party();
  party.id = partyId;
  party.zombiesKilled = 0;
  party.bossesKilled = 0;
  party.towersUpgraded = 0;
  party.maxWaveReached = 0;
  party.waveIndex = 1;
  state.parties.set(partyId, party);
  return party;
}

export function forgetPartyIfEmpty(state: GameState, partyId: string): void {
  if (!partyId) {
    return;
  }
  for (const player of state.players.values()) {
    if (player.partyId === partyId) {
      return;
    }
  }
  state.parties.delete(partyId);
  forgetPartyQuestRoster(partyId);
}

export function addPartyQuestProgress(
  state: GameState,
  player: Player | undefined,
  kind: PartyQuestId,
  amount: number,
): void {
  if (!player || amount <= 0) {
    return;
  }
  if (connectedPartySize(state, player.partyId || player.id) < 2) {
    return;
  }
  const party = ensureParty(state, player.partyId || player.id);
  if (!party) {
    return;
  }
  const stat = partyQuestDef(kind).stat;
  party[stat] = Math.min(UINT32_MAX, (party[stat] ?? 0) + amount);
}

export function connectedPartySize(state: GameState, partyId: string): number {
  if (!partyId) {
    return 0;
  }
  let count = 0;
  for (const member of state.players.values()) {
    if ((member.partyId || member.id) === partyId) {
      count += 1;
    }
  }
  return count;
}

export function applyPartyQuestClaim(
  state: GameState,
  sessionId: string,
  payload: unknown,
  userId?: string,
): void {
  const player = state.players.get(sessionId);
  if (!player) {
    return;
  }
  const quest = parsePartyQuestId(payload);
  if (!quest) {
    return;
  }
  const party = ensureParty(state, player.partyId || sessionId);
  if (!party) {
    return;
  }
  const claimed = claimedCount(player, quest);
  const tier = partyQuestTierAt(quest, claimed);
  if (!tier) {
    return;
  }
  if (partyQuestStat(party, quest) < tier.requirement) {
    return;
  }
  player.gems = addWallet(player.gems, tier.gems);
  player.gold = addWallet(player.gold, tier.gold);
  setClaimedCount(player, quest, claimed + 1);
  rememberPartyQuestClaims(player, userId);
  queueSaveAccountProgress(player, userId);
}

function partyQuestStat(party: Party, quest: PartyQuestId): number {
  return party[partyQuestDef(quest).stat] ?? 0;
}

function claimedCount(player: Player, quest: PartyQuestId): number {
  return player[PARTY_QUEST_CLAIMED_FIELD[quest]] ?? 0;
}

function setClaimedCount(player: Player, quest: PartyQuestId, value: number): void {
  const field: PartyQuestClaimedField = PARTY_QUEST_CLAIMED_FIELD[quest];
  player[field] = Math.min(255, value);
}

function parsePartyQuestId(payload: unknown): PartyQuestId | undefined {
  if (typeof payload === "string") {
    return namedPartyQuest(payload);
  }
  if (payload === null || typeof payload !== "object") {
    return undefined;
  }
  const raw = payload as ClaimPartyQuestPayload;
  if (typeof raw.quest !== "string") {
    return undefined;
  }
  return namedPartyQuest(raw.quest);
}

function namedPartyQuest(value: string): PartyQuestId | undefined {
  const id = value.trim().toLowerCase();
  return isPartyQuestId(id) ? id : undefined;
}

function addWallet(current: number, amount: number | undefined): number {
  const base = Number.isFinite(current) ? current : 0;
  const add = Number.isFinite(amount) ? Number(amount) : 0;
  return Math.min(UINT32_MAX, Math.max(0, Math.floor(base + add)));
}
