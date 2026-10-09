export const SHOP = {
  bow: { gems: 300 },
  sword: { gold: 200 },
  hammer: { gems: 1000 },
  fireball: { gems: 1500 },
  spear: { gems: 800 },
  staff: { gems: 1500 },
  armor: { gems: 500, maxHp: 50 },
  potion: { gold: 100 },
  woodbundle: { gems: 100, grants: { wood: 500 } },
  stonebundle: { gems: 100, grants: { stone: 500 } },
  goldbundle: { gems: 100, grants: { gold: 400 } },
} as const;

/** Gem cost to go from level L → L+1 is `gems[weapon] * L`. Requires stash ≥ `minStashLevel`. */
export const WEAPON_UPGRADES = {
  minStashLevel: 5,
  gems: {
    pickaxe: 300,
    bow: 400,
    sword: 400,
    hammer: 500,
    fireball: 600,
    spear: 450,
    staff: 650,
  },
} as const;
