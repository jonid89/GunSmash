import { GAME_CONFIG, boostedMoveSpeed, mechMoveSpeed, playerExtent } from "@gunsmash/shared";
import type { GameState } from "../state/GameState.js";
import type { StoredInput } from "../types/inputBuffer.js";
import { separatePlayer } from "./collision.js";
import { playerSpeedUntil } from "./consumables.js";
import { playerCanAct } from "./death.js";
import type { SpatialHash } from "./spatialHash.js";

const DT = 1 / GAME_CONFIG.WORLD.TICK_RATE;
const AIM_EPSILON = 0.05;

export function applyMovement(
  state: GameState,
  inputs: Map<string, StoredInput>,
  fastMove: Set<string>,
  hash: SpatialHash,
): void {
  for (const [sessionId, player] of state.players) {
    if (!player.isConnected) {
      continue;
    }
    const input = playerCanAct(player) ? inputs.get(sessionId) : undefined;
    if (input) {
      if (Math.abs(wrapAngle(input.aim - player.aim)) > AIM_EPSILON) {
        player.aim = input.aim;
      }
      const speed = fastMove.has(sessionId)
        ? 800
        : boostedMoveSpeed(mechMoveSpeed(player.mech), playerSpeedUntil(state, sessionId));
      player.x += input.moveX * speed * DT;
      player.y += input.moveY * speed * DT;
    }
    const tryingToMove = Boolean(input && (input.moveX !== 0 || input.moveY !== 0));
    const separated = separatePlayer(state, hash, player.x, player.y, tryingToMove, sessionId);
    player.x = clamp(separated.x, GAME_CONFIG.WORLD.MAP.minX, GAME_CONFIG.WORLD.MAP.maxX);
    player.y = clamp(separated.y, GAME_CONFIG.WORLD.MAP.minY, GAME_CONFIG.WORLD.MAP.maxY);
    hash.upsertPlayer(sessionId, player.x, player.y, playerExtent(), player.partyId || sessionId);
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function wrapAngle(radians: number): number {
  let value = radians;
  while (value > Math.PI) {
    value -= Math.PI * 2;
  }
  while (value < -Math.PI) {
    value += Math.PI * 2;
  }
  return value;
}
