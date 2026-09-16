import {
  TICK_RATE,
  WEAPON_CONE_HALF,
  WEAPON_COOLDOWN,
  WEAPON_DAMAGE,
  WEAPON_RANGE,
  type ShotEvent,
} from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import type { StoredInput } from "../types/inputBuffer.js";

const DT = 1 / TICK_RATE;
const COOLDOWN_SEC = WEAPON_COOLDOWN / 1000;

export function resolveHitscan(
  state: GameState,
  inputs: Map<string, StoredInput>,
  cooldowns: Map<string, number>,
): ShotEvent[] {
  const shots: ShotEvent[] = [];

  for (const sessionId of cooldowns.keys()) {
    const remaining = cooldowns.get(sessionId) ?? 0;
    cooldowns.set(sessionId, Math.max(0, remaining - DT));
  }

  for (const [sessionId, player] of state.players) {
    const input = inputs.get(sessionId);
    if (!input?.isShooting) {
      continue;
    }
    if ((cooldowns.get(sessionId) ?? 0) > 0) {
      continue;
    }

    const hitId = firstZombieInAim(state, player.x, player.y, player.aim);
    if (hitId) {
      const zombie = state.zombies.get(hitId);
      if (zombie) {
        zombie.hp = Math.max(0, zombie.hp - WEAPON_DAMAGE);
        if (zombie.hp <= 0) {
          state.zombies.delete(hitId);
        }
      }
    }

    cooldowns.set(sessionId, COOLDOWN_SEC);
    shots.push({ x: player.x, y: player.y, aim: player.aim });
  }

  return shots;
}

function firstZombieInAim(
  state: GameState,
  originX: number,
  originY: number,
  aim: number,
): string | undefined {
  let closestId: string | undefined;
  let closestDist = WEAPON_RANGE;

  for (const [id, zombie] of state.zombies) {
    const dx = zombie.x - originX;
    const dy = zombie.y - originY;
    const dist = Math.hypot(dx, dy);
    if (dist <= 0 || dist > WEAPON_RANGE) {
      continue;
    }
    const angleTo = Math.atan2(dy, dx);
    if (Math.abs(wrapAngle(angleTo - aim)) > WEAPON_CONE_HALF) {
      continue;
    }
    if (dist < closestDist) {
      closestDist = dist;
      closestId = id;
    }
  }

  return closestId;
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
