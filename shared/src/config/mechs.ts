import type { MechId } from "../catalogs/mechs.js";

/** Character tradeoffs. Gabriel is the baseline. */
export const MECH_SKILLS: Record<
  MechId,
  { hpMul: number; speedMul: number; damageMul: number; label: string }
> = {
  white: { hpMul: 1, speedMul: 1, damageMul: 1, label: "Standard" },
  slate: { hpMul: 0.8, speedMul: 1, damageMul: 1.25, label: "More damage, less HP" },
  red: { hpMul: 1, speedMul: 1.2, damageMul: 0.8, label: "More speed, less damage" },
  green: { hpMul: 1.25, speedMul: 0.85, damageMul: 1, label: "More HP, less speed" },
};
