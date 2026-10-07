export const SHOP = {
  bow: { gems: 40 },
  sword: { gems: 40 },
  hammer: { gems: 60 },
  fireball: { gems: 75 },
  spear: { gems: 50 },
  staff: { gems: 80 },
  armor: { gems: 50, maxHp: 50 },
  potion: { gold: 100 },
  woodbundle: { gems: 10, grants: { wood: 250 } },
  stonebundle: { gems: 10, grants: { stone: 250 } },
  goldbundle: { gems: 15, grants: { gold: 200 } },
} as const;

/** Gem cost to go from level L → L+1 is `gems[weapon] * L`. Requires stash ≥ `minStashLevel`. */
export const WEAPON_UPGRADES = {
  minStashLevel: 5,
  gems: {
    pickaxe: 30,
    bow: 40,
    sword: 40,
    hammer: 50,
    fireball: 60,
    spear: 45,
    staff: 65,
  },
} as const;
