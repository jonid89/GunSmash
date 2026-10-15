export const SHOP = {
  bow: { gold: 300, minStash: 2 },
  sword: { gold: 200, minStash: 2 },
  hammer: { gems: 500, minStash: 2  },
  fireball: { gems: 700, minStash: 2  },
  spear: { gems: 300, minStash: 2  },
  staff: { gems: 700 },
  armor: { gems: 200, maxHp: 50, minStash: 2  },
  potion: { gold: 100 },
  woodbundle: { gems: 50, grants: { wood: 500 } },
  stonebundle: { gems: 50, grants: { stone: 500 } },
  goldbundle: { gems: 50, grants: { gold: 400 } },
} as const;

/** Gem cost to go from level L → L+1 is `gems[weapon] * L`. Requires Castle ≥ `minStashLevel`. */
export const WEAPON_UPGRADES = {
  minStashLevel: 3,
  gems: {
    pickaxe: 100,
    bow: 100,
    sword: 100,
    hammer: 200,
    fireball: 250,
    spear: 150,
    staff: 250,
  },
} as const;
