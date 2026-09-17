import {
  BuildingType,
  DAY_DURATION,
  MAP_BOUNDS,
  NIGHT_DURATION,
  PHASE_DAY,
  PHASE_NIGHT,
  ZombieType,
  type CheatPayload,
} from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import { destroyDeadBuilding } from "./buildings.js";
import type { SpawnContext } from "./waves.js";
import { spawnZombieAt } from "./waves.js";

const CHEAT_RESOURCES = 10_000;
const GOD_HP = 9999;

export function applyCheat(
  state: GameState,
  sessionId: string,
  payload: unknown,
  spawn: SpawnContext,
  godMode: Set<string>,
  fastMove: Set<string>,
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
  if (command === "/god") {
    godMode.add(sessionId);
    player.hp = GOD_HP;
    return undefined;
  }
  if (command === "/day") {
    state.wavePhase = PHASE_DAY;
    state.phaseTimeRemaining = DAY_DURATION;
    return undefined;
  }
  if (command === "/night") {
    state.wavePhase = PHASE_NIGHT;
    state.phaseTimeRemaining = NIGHT_DURATION;
    return undefined;
  }
  if (command === "/spawnzombie") {
    spawnZombieAt(
      state,
      spawn,
      MAP_BOUNDS.width / 2,
      MAP_BOUNDS.height / 2,
      ZombieType.NORMAL,
    );
    return undefined;
  }
  if (command === "/spawnfast") {
    spawnZombieAt(
      state,
      spawn,
      MAP_BOUNDS.width / 2,
      MAP_BOUNDS.height / 2,
      ZombieType.FAST,
    );
    return undefined;
  }
  if (command === "/spawntank") {
    spawnZombieAt(
      state,
      spawn,
      MAP_BOUNDS.width / 2,
      MAP_BOUNDS.height / 2,
      ZombieType.TANK,
    );
    return undefined;
  }
  if (command === "/waveup") {
    state.waveIndex += 1;
    state.wavePhase = PHASE_NIGHT;
    state.phaseTimeRemaining = NIGHT_DURATION;
    return undefined;
  }
  if (command === "/clearzombies") {
    const ids = [...state.zombies.keys()];
    for (const id of ids) {
      state.zombies.delete(id);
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
    return wipePlayerStash(state, sessionId);
  }
  return undefined;
}

function wipePlayerStash(state: GameState, ownerId: string): string | undefined {
  for (const [id, building] of state.buildings) {
    if (building.ownerId !== ownerId || building.type !== BuildingType.STASH) {
      continue;
    }
    building.hp = 0;
    return destroyDeadBuilding(state, id);
  }
  return undefined;
}

function parseCheatCommand(payload: unknown): string | undefined {
  if (typeof payload === "string") {
    return normalizeCommand(payload);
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

function normalizeCommand(value: string): string | undefined {
  const command = value.trim().toLowerCase().split(/\s+/)[0];
  if (!command?.startsWith("/")) {
    return undefined;
  }
  return command;
}
