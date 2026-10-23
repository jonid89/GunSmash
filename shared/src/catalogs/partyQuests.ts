import { GAME_CONFIG } from "../GameConfig.js";

export type PartyQuestId = keyof typeof GAME_CONFIG.PARTY_QUESTS;
export type PartyQuestStat = (typeof GAME_CONFIG.PARTY_QUESTS)[PartyQuestId]["stat"];
export type PartyQuestTier = { requirement: number; gems: number; gold?: number };

export const PARTY_QUEST_CLAIMED_FIELD = {
  kill_zombies: "partyQuestKillZombies",
  kill_bosses: "partyQuestKillBosses",
  upgrade_towers: "partyQuestUpgradeTowers",
  reach_wave: "partyQuestReachWave",
} as const;

export function isPartyQuestId(value: string): value is PartyQuestId {
  return Object.hasOwn(GAME_CONFIG.PARTY_QUESTS, value);
}

export function listPartyQuestIds(): PartyQuestId[] {
  return Object.keys(GAME_CONFIG.PARTY_QUESTS) as PartyQuestId[];
}

export function partyQuestDef(id: PartyQuestId) {
  return GAME_CONFIG.PARTY_QUESTS[id];
}

export function partyQuestTierAt(id: PartyQuestId, claimedCount: number): PartyQuestTier | undefined {
  const tiers = GAME_CONFIG.PARTY_QUESTS[id].tiers;
  return tiers[claimedCount] as PartyQuestTier | undefined;
}
