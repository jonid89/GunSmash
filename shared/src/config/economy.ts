export const SHOP = {
  bow: { gems: 30 },
  sword: { gold: 200 },
  hammer: { gems: 100 },
  fireball: { gems: 150 },
  spear: { gems: 80 },
  staff: { gems: 150 },
  armor: { gems: 50, maxHp: 50 },
  potion: { gold: 100 },
  woodbundle: { gems: 10, grants: { wood: 500 } },
  stonebundle: { gems: 10, grants: { stone: 500 } },
  goldbundle: { gems: 10, grants: { gold: 400 } },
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
