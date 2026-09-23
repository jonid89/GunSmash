import {
  GAME_CONFIG,
  ResourceType,
  WeaponType,
  weaponConeRad,
  type CollectVfxEvent,
  type SwordSwingEvent,
} from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import type { StoredInput } from "../types/inputBuffer.js";
import { hitZombiesInCone } from "./combat.js";
import type { SpatialHash } from "./spatialHash.js";

const axe = GAME_CONFIG.WEAPONS.axe;
const DT = 1 / GAME_CONFIG.WORLD.TICK_RATE;
const COOLDOWN_SEC = axe.cooldown / 1000;

export function applyHarvest(
  state: GameState,
  inputs: Map<string, StoredInput>,
  cooldowns: Map<string, number>,
  hash: SpatialHash,
): { collectVfx: CollectVfxEvent[]; swings: SwordSwingEvent[] } {
  for (const sessionId of cooldowns.keys()) {
    const remaining = cooldowns.get(sessionId) ?? 0;
    cooldowns.set(sessionId, Math.max(0, remaining - DT));
  }

  const collectVfx: CollectVfxEvent[] = [];
  const swings: SwordSwingEvent[] = [];
  for (const [sessionId, player] of state.players) {
    const input = inputs.get(sessionId);
    if (!input?.isHarvesting || input.isShooting || input.isMelee) {
      continue;
    }
    if ((cooldowns.get(sessionId) ?? 0) > 0) {
      continue;
    }

    const node = closestNodeInRange(state, player.x, player.y);
    if (node) {
      if (node.type === ResourceType.WOOD) {
        player.wood += axe.amount;
      } else if (node.type === ResourceType.STONE) {
        player.stone += axe.amount;
      }
      collectVfx.push({ x: node.x, y: node.y });
    }

    hitZombiesInCone(state, player, axe.range, weaponConeRad(axe.cone), axe.damage, hash);
    cooldowns.set(sessionId, COOLDOWN_SEC);
    swings.push({
      x: player.x,
      y: player.y,
      aim: player.aim,
      weapon: WeaponType.AXE,
    });
  }
  return { collectVfx, swings };
}

function closestNodeInRange(state: GameState, x: number, y: number) {
  let closest: { type: string; x: number; y: number } | undefined;
  let closestDist: number = axe.range;
  for (const node of state.resources.values()) {
    const dist = Math.hypot(node.x - x, node.y - y);
    if (dist <= closestDist) {
      closestDist = dist;
      closest = node;
    }
  }
  return closest;
}
