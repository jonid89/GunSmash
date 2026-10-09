import { GAME_CONFIG } from "../GameConfig.js";
import type { PartyQuestKind } from "../config/partyQuests.js";

export type PartyQuestDef = (typeof GAME_CONFIG.PARTY_QUESTS.sequence)[number];

export function listPartyQuests(): readonly PartyQuestDef[] {
  return GAME_CONFIG.PARTY_QUESTS.sequence;
}

export function partyQuestAt(index: number): PartyQuestDef | undefined {
  return GAME_CONFIG.PARTY_QUESTS.sequence[index];
}

export function partyQuestCount(): number {
  return GAME_CONFIG.PARTY_QUESTS.sequence.length;
}

export function isPartyQuestKind(value: string): value is PartyQuestKind {
  return Object.hasOwn(GAME_CONFIG.PARTY_QUEST_KINDS, value);
}
