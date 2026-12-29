import { mechMaxHp } from "@gunsmash/shared";
import type { Player } from "../state/Player.js";

export function applyMechStats(player: Player, refill: boolean): void {
  const nextMax = mechMaxHp(player.mech);
  const prevMax = player.maxHp || nextMax;
  player.maxHp = nextMax;
  if (player.isDead) {
    player.hp = 0;
    return;
  }
  if (refill || player.hp <= 0) {
    player.hp = nextMax;
    return;
  }
  player.hp = Math.max(1, Math.min(nextMax, Math.round((player.hp / prevMax) * nextMax)));
}
