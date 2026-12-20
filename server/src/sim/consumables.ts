import { CONSUMABLE_KIND, CONSUMABLES, GAME_CONFIG } from "@gunsmash/shared";
import { Consumable } from "../state/Consumable.js";
import type { GameState } from "../state/GameState.js";
import type { Player } from "../state/Player.js";
import { PlayerBuff } from "../state/PlayerBuff.js";

const respawnAt = new WeakMap<GameState, Map<string, number>>();

export function spawnConsumables(state: GameState): void {
  state.consumables.clear();
  timersFor(state).clear();
  for (const spawn of CONSUMABLES.SPAWNS) {
    const node = new Consumable();
    node.id = spawn.id;
    node.kind = spawn.kind;
    node.x = spawn.x;
    node.y = spawn.y;
    node.available = true;
    state.consumables.set(spawn.id, node);
  }
}

export function resetConsumables(state: GameState): void {
  spawnConsumables(state);
}

export function tickConsumables(state: GameState): void {
  const now = Date.now();
  const timers = timersFor(state);
  for (const [id, readyAt] of timers) {
    if (readyAt > now) {
      continue;
    }
    const node = state.consumables.get(id);
    if (node) {
      node.available = true;
    }
    timers.delete(id);
  }

  for (const [sessionId, player] of state.players) {
    if (!player.isConnected || player.isDead || player.hp <= 0) {
      continue;
    }
    for (const [id, node] of state.consumables) {
      if (!node.available) {
        continue;
      }
      if (Math.hypot(player.x - node.x, player.y - node.y) > CONSUMABLES.PICKUP_RADIUS) {
        continue;
      }
      if (!applyConsumable(state, sessionId, player, node.kind, now)) {
        continue;
      }
      node.available = false;
      timers.set(id, now + CONSUMABLES.RESPAWN_MS);
      break;
    }
  }
}

export function ensurePlayerBuff(state: GameState, sessionId: string): PlayerBuff {
  let buff = state.buffs.get(sessionId);
  if (!buff) {
    buff = new PlayerBuff();
    buff.speedUntil = 0;
    state.buffs.set(sessionId, buff);
  }
  return buff;
}

export function playerSpeedUntil(state: GameState, sessionId: string): number {
  return state.buffs.get(sessionId)?.speedUntil ?? 0;
}

export function clearPlayerBuffs(state: GameState, sessionId: string, player: Player): void {
  player.shield = 0;
  ensurePlayerBuff(state, sessionId).speedUntil = 0;
}

function applyConsumable(
  state: GameState,
  sessionId: string,
  player: Player,
  kind: string,
  now: number,
): boolean {
  if (kind === CONSUMABLE_KIND.HEALTH) {
    const maxHp = player.maxHp || GAME_CONFIG.PLAYER.MAX_HP;
    if (player.hp >= maxHp) {
      return false;
    }
    player.hp = Math.min(maxHp, player.hp + CONSUMABLES.HEALTH_AMOUNT);
    return true;
  }
  if (kind === CONSUMABLE_KIND.SHIELD) {
    player.shield = CONSUMABLES.SHIELD_AMOUNT;
    return true;
  }
  if (kind === CONSUMABLE_KIND.SPEED) {
    ensurePlayerBuff(state, sessionId).speedUntil = now + CONSUMABLES.SPEED_MS;
    return true;
  }
  return false;
}

function timersFor(state: GameState): Map<string, number> {
  let timers = respawnAt.get(state);
  if (!timers) {
    timers = new Map();
    respawnAt.set(state, timers);
  }
  return timers;
}
