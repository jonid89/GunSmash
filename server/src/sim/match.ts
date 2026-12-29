import { GAME_CONFIG, playerExtent } from "@gunsmash/shared";
import type { GameState } from "../state/GameState.js";
import { pickOpenPlayerSpawn } from "./buildings.js";
import { clearPlayerBuffs, resetConsumables } from "./consumables.js";
import { clearDeathTimers } from "./death.js";
import { applyMechStats } from "./mechStats.js";
import type { SpatialHash } from "./spatialHash.js";
import { clearTanks, type TankContext } from "./tanks.js";

const MATCH = GAME_CONFIG.MATCH;

export function matchIsFighting(state: GameState): boolean {
  return state.matchPhase === MATCH.PHASE_FIGHTING;
}

export function beginMatch(state: GameState): void {
  state.matchPhase = MATCH.PHASE_FIGHTING;
  state.matchEndTime = Date.now() + MATCH.DURATION_MS;
  state.winnerSessionId = "";
}

export function endMatchNow(state: GameState): void {
  if (!matchIsFighting(state)) {
    return;
  }
  state.matchEndTime = Date.now();
}

export function advanceMatch(
  state: GameState,
  hash: SpatialHash,
  lastHitBy: Map<string, string>,
  lastHitWeapon: Map<string, string>,
  tanks: TankContext,
): void {
  if (state.matchPhase === 0) {
    beginMatch(state);
    return;
  }
  if (Date.now() < state.matchEndTime) {
    return;
  }
  if (matchIsFighting(state)) {
    state.matchPhase = MATCH.PHASE_RESULTS;
    state.matchEndTime = Date.now() + MATCH.RESULTS_MS;
    state.winnerSessionId = pickWinnerSessionId(state);
    clearTanks(state, hash, tanks);
    return;
  }
  if (state.matchPhase === MATCH.PHASE_RESULTS) {
    resetMatchPlayers(state, hash, lastHitBy, lastHitWeapon);
    clearTanks(state, hash, tanks);
    beginMatch(state);
  }
}

function pickWinnerSessionId(state: GameState): string {
  let best = -1;
  let winnerId = "";
  let tied = false;
  for (const [sessionId, player] of state.players) {
    if (!player.isConnected) {
      continue;
    }
    const kills = Math.max(0, player.pvpKills ?? 0);
    if (kills > best) {
      best = kills;
      winnerId = sessionId;
      tied = false;
      continue;
    }
    if (kills === best) {
      tied = true;
    }
  }
  return tied ? "" : winnerId;
}

function resetMatchPlayers(
  state: GameState,
  hash: SpatialHash,
  lastHitBy: Map<string, string>,
  lastHitWeapon: Map<string, string>,
): void {
  clearDeathTimers(state);
  lastHitBy.clear();
  lastHitWeapon.clear();
  resetConsumables(state);
  for (const sessionId of state.players.keys()) {
    hash.remove(sessionId);
  }
  for (const [sessionId, player] of state.players) {
    player.pvpKills = 0;
    player.isDead = false;
    applyMechStats(player, true);
    clearPlayerBuffs(state, sessionId, player);
    const spawn = pickOpenPlayerSpawn(state, hash);
    player.x = spawn.x;
    player.y = spawn.y;
    if (player.isConnected) {
      hash.upsertPlayer(sessionId, player.x, player.y, playerExtent(), player.partyId || sessionId);
    }
  }
}
