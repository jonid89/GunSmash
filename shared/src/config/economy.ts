export const SHOP = {
  automaticRifle: { gold: 300, minStash: 2 },
  beamSaber: { gold: 200, minStash: 2 },
  hammer: { gems: 500, minStash: 2  },
  bazooka: { gems: 700, minStash: 2  },
  spear: { gems: 300, minStash: 2  },
  sniper: { gems: 700, minStash: 2 },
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
    automaticRifle: 80,
    beamSaber: 80,
    hammer: 120,
    bazooka: 120,
    spear: 100,
    sniper: 120,
  },
} as const;
