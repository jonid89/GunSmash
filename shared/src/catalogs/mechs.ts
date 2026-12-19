export const MECH_IDS = ["white", "slate", "red", "green"] as const;

export type MechId = (typeof MECH_IDS)[number];

export const DEFAULT_MECH: MechId = "white";

export function isMechId(value: unknown): value is MechId {
  return typeof value === "string" && (MECH_IDS as readonly string[]).includes(value);
}

export function sanitizeMechId(raw: unknown): MechId {
  return isMechId(raw) ? raw : DEFAULT_MECH;
}
