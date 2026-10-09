import { partyQuestAt, partyQuestCount, type PartyQuestKind } from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import { Party } from "../state/Party.js";
import type { Player } from "../state/Player.js";

const UINT32_MAX = 0xffffffff;

let connectedIds = new Set<string>();

export function setPartyQuestPresence(ids: Iterable<string>): void {
  connectedIds = new Set(ids);
}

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
  party.questIndex = 0;
  party.progress = 0;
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
}

export function addPartyQuestProgress(
  state: GameState,
  player: Player | undefined,
  kind: PartyQuestKind,
  amount: number,
): void {
  if (!player || amount <= 0) {
    return;
  }
  const partyId = player.partyId || player.id;
  const party = ensureParty(state, partyId);
  if (!party) {
    return;
  }
  const current = partyQuestAt(party.questIndex);
  if (!current || current.kind !== kind) {
    return;
  }
  party.progress = Math.min(UINT32_MAX, party.progress + amount);
  if (party.progress < current.requirement) {
    return;
  }
  payPartyQuest(state, partyId, current);
  party.questIndex = Math.min(partyQuestCount(), party.questIndex + 1);
  party.progress = 0;
}

function payPartyQuest(
  state: GameState,
  partyId: string,
  quest: NonNullable<ReturnType<typeof partyQuestAt>>,
): void {
  for (const [sessionId, member] of state.players) {
    if ((member.partyId || sessionId) !== partyId) {
      continue;
    }
    if (connectedIds.size > 0 && !connectedIds.has(sessionId)) {
      continue;
    }
    member.gold = Math.min(UINT32_MAX, member.gold + (quest.gold ?? 0));
    member.wood = Math.min(UINT32_MAX, member.wood + (quest.wood ?? 0));
    member.stone = Math.min(UINT32_MAX, member.stone + (quest.stone ?? 0));
    member.gems = Math.min(UINT32_MAX, member.gems + (quest.gems ?? 0));
  }
}
