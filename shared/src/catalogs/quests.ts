import { GAME_CONFIG } from "../GameConfig.js";

export type QuestId = keyof typeof GAME_CONFIG.QUESTS;
export type QuestStat = (typeof GAME_CONFIG.QUESTS)[QuestId]["stat"];
export type QuestTier = { requirement: number; gems: number };

export const QUEST_CLAIMED_FIELD = {
  signup_bonus: "questSignupBonus",
  kill_zombies: "questKillZombies",
  build_structures: "questBuildStructures",
  gather_wood: "questGatherWood",
  gather_stone: "questGatherStone",
  upgrade_buildings: "questUpgradeBuildings",
  play_time: "questPlayTime",
  kill_bosses: "questKillBosses",
} as const;

export function isQuestId(value: string): value is QuestId {
  return Object.hasOwn(GAME_CONFIG.QUESTS, value);
}

export function listQuestIds(): QuestId[] {
  return Object.keys(GAME_CONFIG.QUESTS) as QuestId[];
}

export function questDef(id: QuestId) {
  return GAME_CONFIG.QUESTS[id];
}

export function questTierAt(id: QuestId, claimedCount: number): QuestTier | undefined {
  const tiers = GAME_CONFIG.QUESTS[id].tiers;
  return tiers[claimedCount] as QuestTier | undefined;
}
