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

/** Gem cost to go from level L → L+1 is `gems[weapon] * L`. Requires stash ≥ `minStashLevel`. */
export const WEAPON_UPGRADES = {
  minStashLevel: 5,
  gems: {
    pickaxe: 15,
    bow: 25,
    sword: 35,
    hammer: 40,
    fireball: 30,
    spear: 28,
    staff: 45,
  },
} as const;
