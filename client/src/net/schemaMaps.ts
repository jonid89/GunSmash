import type { FieldBind } from "./colyseus";

export type PosLike = { x: number; y: number; onChange?: unknown };

export type PlayerLike = PosLike & {
  name?: string;
  partyId?: string;
  weapon?: string;
  aim?: number;
  hp?: number;
  maxHp?: number;
  shield?: number;
  wood?: number;
  stone?: number;
  gold?: number;
  gems?: number;
  zombiesKilled?: number;
  pvpKills?: number;
    potions?: number;
    lifetimeZombiesKilled?: number;
    lifetimeWoodGathered?: number;
    lifetimeStoneGathered?: number;
    lifetimeTowersBuilt?: number;
    lifetimeTowersUpgraded?: number;
    lifetimeBossesKilled?: number;
    maxWaveReached?: number;
    playTimeSeconds?: number;
    signupBonusReady?: number;
    questSignupBonus?: number;
    questKillZombies?: number;
    questReachWave?: number;
    questBuildStructures?: number;
    questGatherWood?: number;
    questGatherStone?: number;
    questUpgradeBuildings?: number;
    questPlayTime?: number;
    questKillBosses?: number;
    partyQuestKillZombies?: number;
    partyQuestKillBosses?: number;
    partyQuestUpgradeTowers?: number;
    partyQuestReachWave?: number;
  swordUnlocked?: boolean;
  bowUnlocked?: boolean;
  hammerUnlocked?: boolean;
  fireballUnlocked?: boolean;
  spearUnlocked?: boolean;
  staffUnlocked?: boolean;
  armorUnlocked?: boolean;
  goldArmorUnlocked?: boolean;
  pickaxeLevel?: number;
  bowLevel?: number;
  swordLevel?: number;
  hammerLevel?: number;
  fireballLevel?: number;
  spearLevel?: number;
  staffLevel?: number;
  skinColor?: string;
  shirtColor?: string;
  bodyArmor?: string;
  helmetArmor?: string;
  mech?: string;
  isAuthenticated?: boolean;
  isAdmin?: boolean;
  isDead?: boolean;
  isConnected?: boolean;
};

export function forEachMap<T>(
  map: { forEach: (fn: (value: T, key: string) => void) => void } | undefined,
  fn: (value: T, key: string) => void,
): void {
  map?.forEach((value, key) => {
    fn(value, key);
  });
}

export function iterateMap<T>(
  map: { forEach: (fn: (value: T, key: string) => void) => void } | undefined,
): [string, T][] {
  const entries: [string, T][] = [];
  map?.forEach((value, key) => {
    entries.push([key, value]);
  });
  return entries;
}

export const PLAYER_POSE_FIELDS = ["x", "y", "aim"] as const;
export const PLAYER_VITALS_FIELDS = ["hp", "maxHp", "shield", "isDead", "isConnected"] as const;
export const PLAYER_APPEARANCE_FIELDS = ["skinColor", "shirtColor", "bodyArmor", "helmetArmor"] as const;
export const PLAYER_LOOKS_FIELDS = [
  ...PLAYER_APPEARANCE_FIELDS,
  "isAuthenticated",
  "armorUnlocked",
  "goldArmorUnlocked",
  "gems",
] as const;
export const PLAYER_WALLET_FIELDS = ["wood", "stone", "gold", "gems"] as const;
export const PLAYER_UNLOCK_FIELDS = [
  "swordUnlocked",
  "bowUnlocked",
  "hammerUnlocked",
  "fireballUnlocked",
  "spearUnlocked",
  "staffUnlocked",
  "armorUnlocked",
] as const;
export const PLAYER_WEAPON_LEVEL_FIELDS = [
  "pickaxeLevel",
  "bowLevel",
  "swordLevel",
  "hammerLevel",
  "fireballLevel",
  "spearLevel",
  "staffLevel",
] as const;
export const PLAYER_HUD_FIELDS = [
  ...PLAYER_WALLET_FIELDS,
  "zombiesKilled",
  "pvpKills",
  "shield",
  "mech",
  "potions",
  ...PLAYER_UNLOCK_FIELDS,
  ...PLAYER_WEAPON_LEVEL_FIELDS,
] as const;
export const PLAYER_SHOP_FIELDS = [
  ...PLAYER_WALLET_FIELDS,
  "potions",
  ...PLAYER_UNLOCK_FIELDS,
  ...PLAYER_WEAPON_LEVEL_FIELDS,
] as const;
export const PLAYER_QUEST_FIELDS = [
  "gems",
  "lifetimeZombiesKilled",
  "lifetimeWoodGathered",
  "lifetimeStoneGathered",
  "lifetimeTowersBuilt",
  "lifetimeTowersUpgraded",
  "lifetimeBossesKilled",
  "maxWaveReached",
  "playTimeSeconds",
  "signupBonusReady",
  "questSignupBonus",
  "questKillZombies",
  "questReachWave",
  "questBuildStructures",
  "questGatherWood",
  "questGatherStone",
  "questUpgradeBuildings",
  "questPlayTime",
  "questKillBosses",
  "partyQuestKillZombies",
  "partyQuestKillBosses",
  "partyQuestUpgradeTowers",
  "partyQuestReachWave",
] as const;
export const PLAYER_TEAM_FIELDS = ["name", "hp", "maxHp", "skinColor", "shirtColor", "bodyArmor", "helmetArmor", "partyId", "zombiesKilled"] as const;
export const PLAYER_RANKING_FIELDS = [
  "name",
  "isConnected",
  "pvpKills",
] as const;
export const PLAYER_BUILD_MENU_FIELDS = ["x", "y", "wood", "stone", "gold"] as const;
export const BUILDING_POSE_FIELDS = ["x", "y"] as const;
export const BUILDING_STATS_FIELDS = ["hp", "level"] as const;
export const ZOMBIE_POSE_FIELDS = ["x", "y"] as const;

/** Subscribe to named Schema fields only (not every 20 Hz pose patch). */
export function listenFields(
  bind: FieldBind,
  instance: object | undefined,
  fields: readonly string[],
  handler: () => void,
): void {
  if (!instance) {
    return;
  }
  const proxy = bind(instance);
  for (const field of fields) {
    proxy.listen(field, handler);
  }
}
