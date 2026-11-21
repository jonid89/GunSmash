export const SHOP = {
  bow: { gold: 300, minStash: 2 },
  sword: { gold: 200, minStash: 2 },
  hammer: { gems: 500, minStash: 2  },
  fireball: { gems: 700, minStash: 2  },
  spear: { gems: 300, minStash: 2  },
  staff: { gems: 700, comingSoon: true },
  armor: { gems: 200, maxHp: 50, minStash: 2  },
  goldarmor: { gems: 50 },
  potion: { gold: 100 },
  woodbundle: { gems: 50, grants: { wood: 500 } },
  stonebundle: { gems: 50, grants: { stone: 500 } },
  goldbundle: { gems: 50, grants: { gold: 400 } },
} as const;

/** Gem cost to go from level L → L+1 is `gems[weapon] * L`. Requires Castle ≥ `minStashLevel`. */
export const WEAPON_UPGRADES = {
  minStashLevel: 3,
  gems: {
    pickaxe: 50,
    bow: 80,
    sword: 80,
    hammer: 120,
    fireball: 120,
    spear: 100,
    staff: 120,
  },
} as const;
