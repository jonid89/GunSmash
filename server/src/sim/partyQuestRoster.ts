import { PARTY_QUEST_CLAIMED_FIELD, listPartyQuestIds, type PartyQuestId } from "@nomadfort/shared";
import type { Player } from "../state/Player.js";

const PARTY_QUEST_IDS = listPartyQuestIds();

type PartyQuestClaimedField = (typeof PARTY_QUEST_CLAIMED_FIELD)[PartyQuestId];
type PartyQuestClaims = Record<PartyQuestClaimedField, number>;

const partyQuestRoster = new Map<string, Map<string, PartyQuestClaims>>();

export function restorePartyQuestClaims(player: Player, userId: string): void {
  const partyId = player.partyId || player.id;
  const saved = partyQuestRoster.get(partyId)?.get(userId);
  if (saved) {
    for (const id of PARTY_QUEST_IDS) {
      const field = PARTY_QUEST_CLAIMED_FIELD[id];
      player[field] = Math.min(255, Math.max(player[field] ?? 0, saved[field] ?? 0));
    }
  }
  rememberPartyQuestClaims(player, userId);
}

export function rememberPartyQuestClaims(player: Player | undefined, userId: string | undefined): void {
  if (!player || !userId) {
    return;
  }
  const partyId = player.partyId || player.id;
  if (!partyId) {
    return;
  }
  let byUser = partyQuestRoster.get(partyId);
  if (!byUser) {
    byUser = new Map();
    partyQuestRoster.set(partyId, byUser);
  }
  const previous = byUser.get(userId);
  const next = {} as PartyQuestClaims;
  for (const id of PARTY_QUEST_IDS) {
    const field = PARTY_QUEST_CLAIMED_FIELD[id];
    next[field] = Math.min(255, Math.max(player[field] ?? 0, previous?.[field] ?? 0));
  }
  byUser.set(userId, next);
}

export function forgetPartyQuestRoster(partyId: string): void {
  partyQuestRoster.delete(partyId);
}
