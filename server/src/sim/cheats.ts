import {
  BuildingType,
  GAME_CONFIG,
  defaultZombieType,
  parseZombieTypeToken,
  zombieTypeById,
  type CheatPayload,
} from "@gunsmash/shared";
import type { GameState } from "../state/GameState.js";
import { destroyDeadBuilding, type BuildingContext } from "./buildings.js";
import type { SpatialHash } from "./spatialHash.js";
import type { SpawnContext } from "./waves.js";
import { endMatchNow } from "./match.js";
import { beginWavePhase, spawnZombieAt } from "./waves.js";
import { addPartyQuestProgress, ensureParty } from "./partyQuests.js";
import { addLifetime, syncMaxWaveReached } from "./quests.js";

const CHEAT_RESOURCES = 10_000;
const GOD_HP = 9999;

export function applyCheat(
  state: GameState,
  sessionId: string,
  payload: unknown,
  spawn: SpawnContext,
  godMode: Set<string>,
  fastMove: Set<string>,
  hash: SpatialHash,
  buildings: BuildingContext,
): string | undefined {
  const player = state.players.get(sessionId);
  if (!player?.isAdmin) {
    return undefined;
  }
  const command = parseCheatCommand(payload);
  if (!command) {
    return undefined;
  }

  if (command === "/resources") {
    player.wood = CHEAT_RESOURCES;
    player.stone = CHEAT_RESOURCES;
    return undefined;
  }
  if (command === "/endmatch") {
    endMatchNow(state);
    return undefined;
  }
  if (command === "/god") {
    if (godMode.has(sessionId)) {
      godMode.delete(sessionId);
      player.hp = player.maxHp || GAME_CONFIG.PLAYER.MAX_HP;
    } else {
      godMode.add(sessionId);
      player.hp = GOD_HP;
    }
    return undefined;
  }
  const party = ensureParty(state, player.partyId || sessionId);
  if (command === "/day") {
    beginWavePhase(state, GAME_CONFIG.WAVES.PHASE_DAY);
    return undefined;
  }
  if (command === "/night") {
    spawn.spawnedThisNightByParty.clear();
    spawn.spawnSiteByParty.clear();
    spawn.bossesForWaveByParty.clear();
    beginWavePhase(state, GAME_CONFIG.WAVES.PHASE_NIGHT);
    return undefined;
  }
  if (command === "/spawnzombie") {
    spawnZombieAt(
      state,
      spawn,
      GAME_CONFIG.WORLD.MAP.width / 2,
      GAME_CONFIG.WORLD.MAP.height / 2,
      parseZombieTypeToken(parseCheatArg(payload)) ?? defaultZombieType(),
      hash,
      player.partyId || sessionId,
    );
    return undefined;
  }
  const spawnId = command.startsWith("/spawn") ? command.slice("/spawn".length) : "";
  if (spawnId) {
    const type = zombieTypeById(spawnId);
    if (type !== undefined) {
      spawnZombieAt(
        state,
        spawn,
        GAME_CONFIG.WORLD.MAP.width / 2,
        GAME_CONFIG.WORLD.MAP.height / 2,
        type,
        hash,
        player.partyId || sessionId,
      );
      return undefined;
    }
  }
  if (command === "/gold") {
    player.gold = CHEAT_RESOURCES;
    return undefined;
  }
  if (command === "/gems") {
    player.gems = CHEAT_RESOURCES;
    return undefined;
  }
  if (command === "/addkills") {
    const amount = parseCheatInt(payload);
    if (amount === undefined) {
      return undefined;
    }
    player.zombiesKilled = Math.min(0xffffffff, (player.zombiesKilled ?? 0) + amount);
    player.pvpKills = Math.min(0xffffffff, (player.pvpKills ?? 0) + amount);
    addLifetime(player, amount, "lifetimeZombiesKilled");
    addPartyQuestProgress(state, player, "kill_zombies", amount);
    return undefined;
  }
  if (command === "/setwave") {
    const wave = parseCheatInt(payload);
    if (wave === undefined) {
      return undefined;
    }
    if (party) {
      party.waveIndex = wave;
      spawn.bossesForWaveByParty.delete(party.id);
      spawn.spawnedThisNightByParty.delete(party.id);
      spawn.spawnSiteByParty.delete(party.id);
      beginWavePhase(state, GAME_CONFIG.WAVES.PHASE_DAY);
      syncMaxWaveReached(state, party);
    }
    return undefined;
  }
  if (command === "/clearzombies") {
    const partyId = player.partyId || sessionId;
    const ids: string[] = [];
    state.zombies.forEach((zombie, id) => {
      if (zombie.partyId === partyId) {
        ids.push(id);
      }
    });
    for (const id of ids) {
      state.zombies.delete(id);
      hash.remove(id);
    }
    return undefined;
  }
  if (command === "/speed") {
    if (fastMove.has(sessionId)) {
      fastMove.delete(sessionId);
    } else {
      fastMove.add(sessionId);
    }
    return undefined;
  }
  if (command === "/wipebase") {
    return wipePlayerStash(state, sessionId, buildings);
  }
  return undefined;
}

function wipePlayerStash(
  state: GameState,
  sessionId: string,
  buildings: BuildingContext,
): string | undefined {
  const player = state.players.get(sessionId);
  const partyId = player?.partyId || sessionId;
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

function parseCheatCommand(payload: unknown): string | undefined {
  if (typeof payload === "string") {
    return normalizeCommand(payload.split(/\s+/)[0] ?? payload);
  }
  if (typeof payload !== "object" || payload === null) {
    return undefined;
  }
  const raw = payload as CheatPayload;
  if (typeof raw.command !== "string") {
    return undefined;
  }
  return normalizeCommand(raw.command);
}

function parseCheatArg(payload: unknown): string | undefined {
  if (typeof payload === "string") {
    const parts = payload.trim().split(/\s+/);
    return parts[1];
  }
  if (typeof payload !== "object" || payload === null) {
    return undefined;
  }
  const raw = payload as CheatPayload;
  if (typeof raw.value === "string" && raw.value.trim()) {
    return raw.value.trim();
  }
  if (Array.isArray(raw.args) && raw.args.length > 0) {
    return raw.args[0];
  }
  return undefined;
}

function parseCheatInt(payload: unknown): number | undefined {
  if (typeof payload === "string") {
    const parts = payload.trim().split(/\s+/);
    return parsePositiveInt(parts[1]);
  }
  if (typeof payload !== "object" || payload === null) {
    return undefined;
  }
  const raw = payload as CheatPayload;
  if (typeof raw.value === "string") {
    const fromValue = parsePositiveInt(raw.value);
    if (fromValue !== undefined) {
      return fromValue;
    }
  }
  if (Array.isArray(raw.args) && raw.args.length > 0) {
    return parsePositiveInt(raw.args[0]);
  }
  return undefined;
}

function parsePositiveInt(value: string | undefined): number | undefined {
  if (!value) {
    return undefined;
  }
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return undefined;
  }
  return Math.min(65535, parsed);
}

function normalizeCommand(value: string): string | undefined {
  const command = value.trim().toLowerCase().split(/\s+/)[0];
  if (!command?.startsWith("/")) {
    return undefined;
  }
  return command;
}
