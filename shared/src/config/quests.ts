function sequentialTiers(count: number, gems: number): { requirement: number; gems: number }[] {
  const tiers: { requirement: number; gems: number }[] = [];
  for (let i = 1; i <= count; i += 1) {
    tiers.push({ requirement: i, gems });
  }
  return tiers;
}

export const QUESTS = {
  kill_zombies: {
    title: "Zombie Slayer",
    description: "Kill zombies",
    stat: "lifetimeZombiesKilled",
    tiers: [
      { requirement: 10, gems: 5 },
      { requirement: 50, gems: 15 },
      { requirement: 150, gems: 40 },
      { requirement: 400, gems: 80 },
    ],
  },
  reach_wave: {
    title: "Night Watch",
    description: "Reach a wave",
    stat: "maxWaveReached",
    tiers: [
      { requirement: 3, gems: 8 },
      { requirement: 5, gems: 16 },
      { requirement: 10, gems: 32 },
      { requirement: 20, gems: 64 },
    ],
  },
  build_structures: {
    title: "Builder",
    description: "Build towers",
    stat: "lifetimeTowersBuilt",
    tiers: [
      { requirement: 1, gems: 5 },
      { requirement: 3, gems: 12 },
      { requirement: 8, gems: 25 },
      { requirement: 15, gems: 50 },
    ],
  },
  gather_wood: {
    title: "Lumberjack",
    description: "Gather wood",
    stat: "lifetimeWoodGathered",
    tiers: [
      { requirement: 50, gems: 5 },
      { requirement: 200, gems: 15 },
      { requirement: 500, gems: 30 },
      { requirement: 1500, gems: 60 },
    ],
  },
  gather_stone: {
    title: "Stonecutter",
    description: "Gather stone",
    stat: "lifetimeStoneGathered",
    tiers: [
      { requirement: 50, gems: 5 },
      { requirement: 200, gems: 15 },
      { requirement: 500, gems: 30 },
      { requirement: 1500, gems: 60 },
    ],
  },
  upgrade_buildings: {
    title: "Foreman",
    description: "Upgrade towers",
    stat: "lifetimeTowersUpgraded",
    tiers: [
      { requirement: 1, gems: 8 },
      { requirement: 5, gems: 20 },
      { requirement: 15, gems: 40 },
      { requirement: 40, gems: 80 },
    ],
  },
  kill_bosses: {
    title: "Boss Hunter",
    description: "Kill bosses",
    stat: "lifetimeBossesKilled",
    tiers: sequentialTiers(20, 20),
  },
  play_time: {
    title: "Survivor",
    description: "Play time",
    stat: "playTimeSeconds",
    format: "duration",
    tiers: [
      { requirement: 600, gems: 5 },
      { requirement: 3600, gems: 10 },
      { requirement: 10800, gems: 15 },
      { requirement: 36000, gems: 20 },
      { requirement: 54000, gems: 35 },
      { requirement: 86400, gems: 60 },
    ],
  },
} as const;
