import { BuildingType, GAME_CONFIG, playerExtent, type PlayerDeadEvent } from "@nomadfort/shared";
import type { GameState } from "../state/GameState.js";
import type { Player } from "../state/Player.js";
import { destroyDeadBuilding, pickOpenPlayerSpawn, type BuildingContext } from "./buildings.js";
import { connectedPartySize } from "./partyQuests.js";
import type { SpatialHash } from "./spatialHash.js";

const DEATH_MS = 3000;
const reviveAt = new WeakMap<GameState, Map<string, number>>();

export function playerCanAct(player: Player): boolean {
  return player.isConnected && !player.isDead && player.hp > 0;
}

export function collectPlayerDeaths(state: GameState, godMode: Set<string>): PlayerDeadEvent[] {
  const deaths: PlayerDeadEvent[] = [];
  const timers = timersFor(state);
  const now = Date.now();
  for (const [sessionId, player] of state.players) {
    if (godMode.has(sessionId) || !player.isConnected || player.hp > 0 || player.isDead) {
      continue;
    }
    player.isDead = true;
    player.wood = 0;
    player.stone = 0;
    player.gold = 0;
    timers.set(sessionId, now + DEATH_MS);
    deaths.push({ sessionId, x: player.x, y: player.y });
  }
  return deaths;
}

export function respawnDeadPlayers(
  state: GameState,
  godMode: Set<string>,
  hash: SpatialHash,
  buildings: BuildingContext,
): string[] {
  const wiped: string[] = [];
  const timers = timersFor(state);
  const now = Date.now();
  for (const [sessionId, player] of state.players) {
    if (godMode.has(sessionId) || !player.isDead) {
      continue;
    }
    if ((timers.get(sessionId) ?? 0) > now) {
      continue;
    }
    const partyId = player.partyId || sessionId;
    if (connectedPartySize(state, partyId) === 1) {
      const partyIdWiped = destroyPartyCastle(state, partyId, buildings);
      if (partyIdWiped) {
        wiped.push(partyIdWiped);
      }
    }
    player.hp = player.maxHp || GAME_CONFIG.PLAYER.MAX_HP;
    const spawn = pickOpenPlayerSpawn(state, hash);
    player.x = spawn.x;
    player.y = spawn.y;
    player.isDead = false;
    timers.delete(sessionId);
    if (player.isConnected) {
      hash.upsertPlayer(sessionId, player.x, player.y, playerExtent(), player.partyId || sessionId);
    }
  }
  return wiped;
}

function destroyPartyCastle(
  state: GameState,
  partyId: string,
  buildings: BuildingContext,
): string | undefined {
  for (const [id, building] of state.buildings) {
    if (building.type !== BuildingType.CASTLE) {
      continue;
    }
    if ((building.partyId || building.ownerId) !== partyId) {
      continue;
    }
    building.hp = 0;
    return destroyDeadBuilding(state, id, buildings);
  }
  return undefined;
}

function timersFor(state: GameState): Map<string, number> {
  let timers = reviveAt.get(state);
  if (!timers) {
    timers = new Map();
    reviveAt.set(state, timers);
  }
  return timers;
}
