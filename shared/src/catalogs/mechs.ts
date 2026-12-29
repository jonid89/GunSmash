import { MECH_SKILLS } from "../config/mechs.js";
import { PLAYER } from "../config/player.js";

export const MECH_IDS = ["white", "slate", "red", "green"] as const;

export type MechId = (typeof MECH_IDS)[number];

export const DEFAULT_MECH: MechId = "white";

export function isMechId(value: unknown): value is MechId {
  return typeof value === "string" && (MECH_IDS as readonly string[]).includes(value);
}

export function sanitizeMechId(raw: unknown): MechId {
  return isMechId(raw) ? raw : DEFAULT_MECH;
}

export function mechSkills(raw: unknown): (typeof MECH_SKILLS)[MechId] {
  return MECH_SKILLS[sanitizeMechId(raw)];
}

export function mechMaxHp(raw: unknown): number {
  return Math.max(1, Math.round(PLAYER.MAX_HP * mechSkills(raw).hpMul));
}

export function mechMoveSpeed(raw: unknown): number {
  return PLAYER.SPEED * mechSkills(raw).speedMul;
}

export function mechDamage(raw: unknown, damage: number): number {
  return Math.max(1, Math.round(damage * mechSkills(raw).damageMul));
}
