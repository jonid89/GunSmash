export type PosLike = { x: number; y: number; onChange?: unknown };

export type PlayerLike = PosLike & {
  name?: string;
  partyId?: string;
  weapon?: string;
  aim?: number;
  hp?: number;
  maxHp?: number;
  wood?: number;
  stone?: number;
  gold?: number;
  gems?: number;
  zombiesKilled?: number;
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
  pickaxeLevel?: number;
  bowLevel?: number;
  swordLevel?: number;
  hammerLevel?: number;
  fireballLevel?: number;
  spearLevel?: number;
  staffLevel?: number;
  skinColor?: string;
  shirtColor?: string;
  isAuthenticated?: boolean;
  isAdmin?: boolean;
  isDead?: boolean;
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

/** Subscribe to named Schema fields only (not every 20 Hz pose patch). */
export function listenFields(
  bind: (instance: never) => { listen: (field: string, cb: () => void) => unknown },
  instance: object | undefined,
  fields: readonly string[],
  handler: () => void,
): void {
  if (!instance) {
    return;
  }
  const proxy = bind(instance as never);
  for (const field of fields) {
    proxy.listen(field, handler);
  }
}
