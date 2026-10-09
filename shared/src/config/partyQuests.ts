export const PARTY_QUESTS = {
  kill_zombies: {
    title: "Pack Hunt",
    description: "Kill zombies",
    stat: "zombiesKilled",
    tiers: [
      { requirement: 25, gems: 40, gold: 40 },
      { requirement: 75, gems: 60, gold: 80 },
      { requirement: 150, gems: 80, gold: 120 },
      { requirement: 250, gems: 100, gold: 160 },
      { requirement: 400, gems: 120, gold: 200 },
      { requirement: 600, gems: 150, gold: 260 },
      { requirement: 1000, gems: 180, gold: 320 },
    ],
  },
  kill_bosses: {
    title: "Boss Raid",
    description: "Kill bosses",
    stat: "bossesKilled",
    tiers: [
      { requirement: 1, gems: 100, gold: 60 },
      { requirement: 3, gems: 160, gold: 100 },
      { requirement: 6, gems: 200, gold: 140 },
      { requirement: 10, gems: 250, gold: 180 },
      { requirement: 15, gems: 300, gold: 220 },
      { requirement: 25, gems: 400, gold: 300 },
    ],
  },
  upgrade_towers: {
    title: "Forge Ahead",
    description: "Upgrade towers",
    stat: "towersUpgraded",
    tiers: [
      { requirement: 5, gems: 40, gold: 50 },
      { requirement: 15, gems: 80, gold: 90 },
      { requirement: 30, gems: 100, gold: 130 },
      { requirement: 50, gems: 120, gold: 170 },
      { requirement: 80, gems: 150, gold: 220 },
      { requirement: 120, gems: 180, gold: 280 },
    ],
  },
} as const;
