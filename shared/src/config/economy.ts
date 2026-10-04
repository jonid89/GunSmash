export const SHOP = {
  bow: { gems: 50 },
  sword: { gems: 100 },
  hammer: { gems: 125 },
  fireball: { gems: 90 },
  spear: { gems: 80 },
  staff: { gems: 150 },
  armor: { gems: 50, maxHp: 50 },
  potion: { gold: 100 },
  woodbundle: { gems: 5, grants: { wood: 250 } },
  stonebundle: { gems: 5, grants: { stone: 250 } },
  goldbundle: { gems: 10, grants: { gold: 200 } },
} as const;
