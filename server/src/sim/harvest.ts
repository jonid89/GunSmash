import { GAME_CONFIG, ResourceType, type CollectVfxEvent } from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import type { StoredInput } from "../types/inputBuffer.js";

const HARVEST = GAME_CONFIG.WEAPONS.HARVEST;
const DT = 1 / GAME_CONFIG.WORLD.TICK_RATE;
const COOLDOWN_SEC = HARVEST.COOLDOWN_MS / 1000;

export function applyHarvest(
  state: GameState,
  inputs: Map<string, StoredInput>,
  cooldowns: Map<string, number>,
): CollectVfxEvent[] {
  for (const sessionId of cooldowns.keys()) {
    const remaining = cooldowns.get(sessionId) ?? 0;
    cooldowns.set(sessionId, Math.max(0, remaining - DT));
  }

  const vfx: CollectVfxEvent[] = [];
  for (const [sessionId, player] of state.players) {
    const input = inputs.get(sessionId);
    if (!input?.isHarvesting || input.isShooting || input.isMelee) {
      continue;
    }
    if ((cooldowns.get(sessionId) ?? 0) > 0) {
      continue;
    }

    const node = closestNodeInRange(state, player.x, player.y);
    if (!node) {
      continue;
    }

    if (node.type === ResourceType.WOOD) {
      player.wood += HARVEST.AMOUNT;
    } else if (node.type === ResourceType.STONE) {
      player.stone += HARVEST.AMOUNT;
    } else {
      continue;
    }

    cooldowns.set(sessionId, COOLDOWN_SEC);
    vfx.push({ x: node.x, y: node.y });
  }
  return vfx;
}

function closestNodeInRange(state: GameState, x: number, y: number) {
  let closest: { type: string; x: number; y: number } | undefined;
  let closestDist: number = HARVEST.RANGE;
  for (const node of state.resources.values()) {
    const dist = Math.hypot(node.x - x, node.y - y);
    if (dist <= closestDist) {
      closestDist = dist;
      closest = node;
    }
  }
  return closest;
}
