import { GAME_CONFIG } from "../GameConfig.js";

export const WeaponType = {
  PICKAXE: "pickaxe",
  AUTOMATIC_RIFLE: "automaticRifle",
  BEAM_SABER: "beamSaber",
  HAMMER: "hammer",
  BAZOOKA: "bazooka",
  SPEAR: "spear",
  SNIPER: "sniper",
} as const;

export type WeaponType = (typeof WeaponType)[keyof typeof WeaponType];

export type WeaponLevelStats = {
  damage: number;
  range: number;
  cooldown: number;
  cone: number;
  amount?: number;
  repair?: number;
  knockback?: number;
  aoeRadius?: number;
  chainCount?: number;
  chainRange?: number;
};

export type WeaponLevelFields = {
  pickaxeLevel?: number;
  bowLevel?: number;
  swordLevel?: number;
  hammerLevel?: number;
  fireballLevel?: number;
  spearLevel?: number;
  staffLevel?: number;
};

type PerLevel = {
  damage?: number;
  range?: number;
  cooldown?: number;
  amount?: number;
  repair?: number;
  knockback?: number;
  aoeRadius?: number;
  chainCount?: number;
  chainRange?: number;
};

export function isWeaponType(value: string): value is WeaponType {
  return Object.hasOwn(GAME_CONFIG.WEAPONS, value);
}

export function isHeldWeapon(value: string): value is WeaponType | "potion" {
  return isWeaponType(value) || value === "potion";
}

export function heldVisualId(held: string | undefined): string {
  if (held === "potion") {
    return GAME_CONFIG.ITEMS.potion.visualId;
  }
  if (held && isWeaponType(held)) {
    return weaponVisualId(held);
  }
  return GAME_CONFIG.WEAPONS.pickaxe.visualId;
}

export function weaponDef(type: WeaponType) {
  return GAME_CONFIG.WEAPONS[type];
}

export function weaponVisualId(type: WeaponType): string {
  return GAME_CONFIG.WEAPONS[type].visualId;
}

export function weaponDisplayName(weapon: string | undefined): string {
  if (weapon === WeaponType.AUTOMATIC_RIFLE) {
    return "Automatic Rifle";
  }
  if (weapon === WeaponType.BEAM_SABER) {
    return "Beam Saber";
  }
  if (weapon === WeaponType.BAZOOKA) {
    return "Bazooka";
  }
  if (weapon === WeaponType.SNIPER) {
    return "Sniper";
  }
  if (weapon === WeaponType.HAMMER) {
    return "Hammer";
  }
  if (weapon === WeaponType.SPEAR) {
    return "Spear";
  }
  if (weapon === WeaponType.PICKAXE) {
    return "Pickaxe";
  }
  if (weapon === "tank") {
    return "Tank";
  }
  return "Weapon";
}

export function weaponConeRad(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function weaponMaxLevel(): number {
  return GAME_CONFIG.WEAPON_PROGRESSION.maxLevel;
}

export function playerWeaponLevel(player: WeaponLevelFields, type: WeaponType): number {
  const raw =
    type === WeaponType.PICKAXE
      ? player.pickaxeLevel
      : type === WeaponType.AUTOMATIC_RIFLE
        ? player.bowLevel
        : type === WeaponType.BEAM_SABER
          ? player.swordLevel
          : type === WeaponType.HAMMER
            ? player.hammerLevel
            : type === WeaponType.BAZOOKA
              ? player.fireballLevel
              : type === WeaponType.SPEAR
                ? player.spearLevel
                : player.staffLevel;
  return clampWeaponLevel(raw ?? 1);
}

export function weaponStats(type: WeaponType, level = 1): WeaponLevelStats {
  const def = GAME_CONFIG.WEAPONS[type];
  const steps = clampWeaponLevel(level) - 1;
  const per = def.perLevel as PerLevel;
  const minCd = GAME_CONFIG.WEAPON_PROGRESSION.minCooldown;
  const stats: WeaponLevelStats = {
    damage: scaled(def.damage, per.damage, steps, 1),
    range: scaled(def.range, per.range, steps, 1),
    cooldown: scaled(def.cooldown, per.cooldown, steps, minCd),
    cone: def.cone,
  };
  if ("amount" in def) {
    stats.amount = scaled(def.amount, per.amount, steps, 1);
  }
  if ("repair" in def) {
    stats.repair = scaled(def.repair, per.repair, steps, 1);
  }
  if ("knockback" in def) {
    stats.knockback = scaled(def.knockback, per.knockback, steps, 0);
  }
  if ("aoeRadius" in def) {
    stats.aoeRadius = scaled(def.aoeRadius, per.aoeRadius, steps, 1);
  }
  if ("chainCount" in def) {
    stats.chainCount = scaled(def.chainCount, per.chainCount, steps, 1);
  }
  if ("chainRange" in def) {
    stats.chainRange = scaled(def.chainRange, per.chainRange, steps, 1);
  }
  return stats;
}

export function weaponUpgradeMinStash(): number {
  return GAME_CONFIG.WEAPON_UPGRADES.minStashLevel;
}

export function weaponUpgradeGemCost(type: WeaponType, currentLevel: number): number {
  const base = GAME_CONFIG.WEAPON_UPGRADES.gems[type];
  const level = Math.max(1, Math.floor(currentLevel));
  return base * level;
}

function clampWeaponLevel(level: number): number {
  if (!Number.isFinite(level)) {
    return 1;
  }
  return Math.min(weaponMaxLevel(), Math.max(1, Math.floor(level)));
}

function scaled(base: number, per: number | undefined, steps: number, min: number): number {
  return Math.max(min, Math.round(base + steps * (per ?? 0)));
}
