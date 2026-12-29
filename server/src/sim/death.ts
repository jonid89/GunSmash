import { playerExtent, type PlayerDeadEvent } from "@gunsmash/shared";
import type { GameState } from "../state/GameState.js";
import type { Player } from "../state/Player.js";
import { pickOpenPlayerSpawn, type BuildingContext } from "./buildings.js";
import { clearPlayerBuffs } from "./consumables.js";
import { applyMechStats } from "./mechStats.js";
import type { SpatialHash } from "./spatialHash.js";

const DEATH_MS = 3000;
const reviveAt = new WeakMap<GameState, Map<string, number>>();

export function playerCanAct(player: Player): boolean {
  return player.isConnected && !player.isDead && player.hp > 0;
}

export function collectPlayerDeaths(
  state: GameState,
  godMode: Set<string>,
  lastHitBy: Map<string, string>,
  lastHitWeapon: Map<string, string>,
): PlayerDeadEvent[] {
  const deaths: PlayerDeadEvent[] = [];
  const timers = timersFor(state);
  const now = Date.now();
  for (const [sessionId, player] of state.players) {
    if (godMode.has(sessionId) || !player.isConnected || player.hp > 0 || player.isDead) {
      continue;
    }
    player.isDead = true;
    clearPlayerBuffs(state, sessionId, player);
    player.wood = 0;
    player.stone = 0;
    player.gold = 0;
    timers.set(sessionId, now + DEATH_MS);
    const killerId = lastHitBy.get(sessionId);
    const killer = killerId ? state.players.get(killerId) : undefined;
    const weapon = lastHitWeapon.get(sessionId);
    if (killer && killerId !== sessionId) {
      killer.pvpKills = Math.min(0xffffffff, (killer.pvpKills ?? 0) + 1);
    }
    lastHitBy.delete(sessionId);
    lastHitWeapon.delete(sessionId);
    const death: PlayerDeadEvent = {
      sessionId,
      x: player.x,
      y: player.y,
      victimName: player.name,
    };
    if (killer && killerId && killerId !== sessionId) {
      death.killerSessionId = killerId;
      death.killerName = killer.name;
      if (weapon) {
        death.weapon = weapon;
      }
    } else if (killerId && weapon === "tank") {
      death.killerSessionId = killerId;
      death.killerName = "Tank";
      death.weapon = "tank";
    }
    deaths.push(death);
  }
  return deaths;
}

export function respawnDeadPlayers(
  state: GameState,
  godMode: Set<string>,
  hash: SpatialHash,
  _buildings: BuildingContext,
  lastHitBy: Map<string, string>,
  lastHitWeapon: Map<string, string>,
): string[] {
  const timers = timersFor(state);
  const now = Date.now();
  for (const [sessionId, player] of state.players) {
    if (godMode.has(sessionId) || !player.isDead) {
      continue;
    }
    if ((timers.get(sessionId) ?? 0) > now) {
      continue;
    }
    hash.remove(sessionId);
    const spawn = pickOpenPlayerSpawn(state, hash);
    player.isDead = false;
    applyMechStats(player, true);
    clearPlayerBuffs(state, sessionId, player);
    player.x = spawn.x;
    player.y = spawn.y;
    timers.delete(sessionId);
    lastHitBy.delete(sessionId);
    lastHitWeapon.delete(sessionId);
    if (player.isConnected) {
      hash.upsertPlayer(sessionId, player.x, player.y, playerExtent(), player.partyId || sessionId);
    }
  }
  return [];
}

export function clearDeathTimers(state: GameState): void {
  timersFor(state).clear();
}

function timersFor(state: GameState): Map<string, number> {
  let timers = reviveAt.get(state);
  if (!timers) {
    timers = new Map();
    reviveAt.set(state, timers);
  }
  return timers;
}
