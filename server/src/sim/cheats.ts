import {
  DAY_DURATION,
  NIGHT_DURATION,
  PHASE_DAY,
  PHASE_NIGHT,
  type CheatPayload,
} from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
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
): void {
  const player = state.players.get(sessionId);
  if (!player?.isAdmin) {
    return;
  }
  const command = parseCheatCommand(payload);
  if (!command) {
    return;
  }

  if (command === "/resources") {
    player.wood = CHEAT_RESOURCES;
    player.stone = CHEAT_RESOURCES;
    return;
  }
  if (command === "/god") {
    godMode.add(sessionId);
    player.hp = GOD_HP;
    return;
  }
  if (command === "/day") {
    state.wavePhase = PHASE_DAY;
    state.phaseTimeRemaining = DAY_DURATION;
    return;
  }
  if (command === "/night") {
    state.wavePhase = PHASE_NIGHT;
    state.phaseTimeRemaining = NIGHT_DURATION;
    return;
  }
  if (command === "/spawnzombie") {
    spawnZombieAt(state, spawn, player.x, player.y);
  }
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
