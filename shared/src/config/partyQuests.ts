export const PARTY_QUESTS = {
  kill_zombies: {
    title: "Pack Hunt",
    description: "Kill zombies",
    stat: "zombiesKilled",
    tiers: [
      { requirement: 100, gems: 40},
      { requirement: 300, gems: 60},
      { requirement: 600, gems: 80},
      { requirement: 1000, gems: 100},
      { requirement: 1200, gems: 120},
      { requirement: 1800, gems: 150},
      { requirement: 3000, gems: 180},
    ],
  },
  kill_bosses: {
    title: "Boss Raid",
    description: "Kill bosses",
    stat: "bossesKilled",
    tiers: [
      { requirement: 2, gems: 100},
      { requirement: 6, gems: 160},
      { requirement: 12, gems: 200},
      { requirement: 20, gems: 250},
      { requirement: 30, gems: 300},
      { requirement: 50, gems: 400},
    ],
  },
  upgrade_towers: {
    title: "Forge Ahead",
    description: "Upgrade towers",
    stat: "towersUpgraded",
    tiers: [
      { requirement: 10, gems: 40},
      { requirement: 30, gems: 80},
      { requirement: 60, gems: 100},
      { requirement: 100, gems: 120},
      { requirement: 160, gems: 150},
      { requirement: 240, gems: 180},
    ],
  },
} as const;
