import { CONSUMABLE_KIND, CONSUMABLES, GAME_CONFIG, mapObstacleBlocks, playerExtent } from "@gunsmash/shared";
import { Consumable } from "../state/Consumable.js";
import type { GameState } from "../state/GameState.js";
import type { Player } from "../state/Player.js";
import { PlayerBuff } from "../state/PlayerBuff.js";

const respawnAt = new WeakMap<GameState, Map<string, number>>();

export function spawnConsumables(state: GameState): void {
  state.consumables.clear();
  timersFor(state).clear();
  const placed: { x: number; y: number }[] = [];
  CONSUMABLES.KINDS.forEach((kind, index) => {
    const spot = pickOpenConsumableSpot(placed);
    placed.push(spot);
    const node = new Consumable();
    node.id = `c${index}`;
    node.kind = kind;
    node.x = spot.x;
    node.y = spot.y;
    node.available = true;
    state.consumables.set(node.id, node);
  });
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
      const others: { x: number; y: number }[] = [];
      for (const [otherId, other] of state.consumables) {
        if (otherId !== id && other.available) {
          others.push({ x: other.x, y: other.y });
        }
      }
      const spot = pickOpenConsumableSpot(others);
      node.x = spot.x;
      node.y = spot.y;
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
    buff.radarUntil = 0;
    buff.fireballShots = 0;
    buff.staffShots = 0;
    state.buffs.set(sessionId, buff);
  }
  return buff;
}

export function playerSpeedUntil(state: GameState, sessionId: string): number {
  return state.buffs.get(sessionId)?.speedUntil ?? 0;
}

export function playerSpecialShots(state: GameState, sessionId: string, weapon: string): number {
  const buff = state.buffs.get(sessionId);
  if (weapon === "bazooka") {
    return buff?.fireballShots ?? 0;
  }
  if (weapon === "sniper") {
    return buff?.staffShots ?? 0;
  }
  return 0;
}

export function consumeSpecialShot(state: GameState, sessionId: string, player: Player, weapon: string): boolean {
  const buff = ensurePlayerBuff(state, sessionId);
  if (weapon === "bazooka") {
    if (buff.fireballShots <= 0) {
      player.fireballUnlocked = false;
      return false;
    }
    buff.fireballShots -= 1;
    if (buff.fireballShots <= 0) {
      player.fireballUnlocked = false;
      if (player.weapon === "bazooka") {
        player.weapon = "automaticRifle";
      }
    }
    return true;
  }
  if (weapon === "sniper") {
    if (buff.staffShots <= 0) {
      player.staffUnlocked = false;
      return false;
    }
    buff.staffShots -= 1;
    if (buff.staffShots <= 0) {
      player.staffUnlocked = false;
      if (player.weapon === "sniper") {
        player.weapon = "automaticRifle";
      }
    }
    return true;
  }
  return true;
}

export function clearPlayerBuffs(state: GameState, sessionId: string, player: Player): void {
  player.shield = 0;
  player.fireballUnlocked = false;
  player.staffUnlocked = false;
  if (player.weapon === "bazooka" || player.weapon === "sniper") {
    player.weapon = "automaticRifle";
  }
  const buff = ensurePlayerBuff(state, sessionId);
  buff.speedUntil = 0;
  buff.radarUntil = 0;
  buff.fireballShots = 0;
  buff.staffShots = 0;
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
    if (player.shield >= CONSUMABLES.SHIELD_AMOUNT) {
      return false;
    }
    player.shield = CONSUMABLES.SHIELD_AMOUNT;
    return true;
  }
  if (kind === CONSUMABLE_KIND.SPEED) {
    ensurePlayerBuff(state, sessionId).speedUntil = now + CONSUMABLES.SPEED_MS;
    return true;
  }
  if (kind === CONSUMABLE_KIND.RADAR) {
    ensurePlayerBuff(state, sessionId).radarUntil = now + CONSUMABLES.RADAR_MS;
    return true;
  }
  if (kind === CONSUMABLE_KIND.BAZOOKA) {
    const buff = ensurePlayerBuff(state, sessionId);
    if (buff.fireballShots >= CONSUMABLES.WEAPON_SHOTS) {
      return false;
    }
    buff.fireballShots = CONSUMABLES.WEAPON_SHOTS;
    player.fireballUnlocked = true;
    player.weapon = "bazooka";
    return true;
  }
  if (kind === CONSUMABLE_KIND.SNIPER) {
    const buff = ensurePlayerBuff(state, sessionId);
    if (buff.staffShots >= CONSUMABLES.WEAPON_SHOTS) {
      return false;
    }
    buff.staffShots = CONSUMABLES.WEAPON_SHOTS;
    player.staffUnlocked = true;
    player.weapon = "sniper";
    return true;
  }
  return false;
}

function pickOpenConsumableSpot(occupied: readonly { x: number; y: number }[]): { x: number; y: number } {
  const map = GAME_CONFIG.WORLD.MAP;
  const margin = CONSUMABLES.SPAWN_MARGIN;
  const pad = Math.max(CONSUMABLES.PICKUP_RADIUS, playerExtent() + 4);
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const x = map.minX + margin + Math.random() * (map.width - margin * 2);
    const y = map.minY + margin + Math.random() * (map.height - margin * 2);
    if (mapObstacleBlocks(x, y, pad)) {
      continue;
    }
    if (occupied.some((spot) => Math.hypot(spot.x - x, spot.y - y) < CONSUMABLES.SPAWN_GAP)) {
      continue;
    }
    return { x, y };
  }
  for (let y = map.minY + margin; y <= map.maxY - margin; y += 24) {
    for (let x = map.minX + margin; x <= map.maxX - margin; x += 24) {
      if (mapObstacleBlocks(x, y, pad)) {
        continue;
      }
      if (occupied.some((spot) => Math.hypot(spot.x - x, spot.y - y) < CONSUMABLES.SPAWN_GAP)) {
        continue;
      }
      return { x, y };
    }
  }
  return { x: (map.minX + map.maxX) / 2, y: (map.minY + map.maxY) / 2 };
}

function timersFor(state: GameState): Map<string, number> {
  let timers = respawnAt.get(state);
  if (!timers) {
    timers = new Map();
    respawnAt.set(state, timers);
  }
  return timers;
}
