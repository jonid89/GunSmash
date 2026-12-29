import { GAME_CONFIG, type CheatPayload } from "@gunsmash/shared";
import type { GameState } from "../state/GameState.js";
import type { BuildingContext } from "./buildings.js";
import type { SpatialHash } from "./spatialHash.js";
import type { SpawnContext } from "./waves.js";
import { endMatchNow } from "./match.js";
import { clearTanks, spawnTankNow, type TankContext } from "./tanks.js";
import { addPartyQuestProgress } from "./partyQuests.js";
import { addLifetime } from "./quests.js";

const GOD_HP = 9999;

export function applyCheat(
  state: GameState,
  sessionId: string,
  payload: unknown,
  _spawn: SpawnContext,
  godMode: Set<string>,
  fastMove: Set<string>,
  hash: SpatialHash,
  _buildings: BuildingContext,
  tanks: TankContext,
): string | undefined {
  const player = state.players.get(sessionId);
  if (!player?.isAdmin) {
    return undefined;
  }
  const command = parseCheatCommand(payload);
  if (!command) {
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
  if (command === "/clearzombies" || command === "/cleartanks") {
    clearTanks(state, hash, tanks);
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
  if (command === "/spawntank" || command === "/spawnzombie") {
    spawnTankNow(state, hash, tanks);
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
