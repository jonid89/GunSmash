import {
  SWORD_CONE_HALF,
  SWORD_COOLDOWN,
  SWORD_DAMAGE,
  SWORD_RANGE,
  SWORD_UNLOCK_KILLS,
  TICK_RATE,
  WEAPON_CONE_HALF,
  WEAPON_COOLDOWN,
  WEAPON_DAMAGE,
  WEAPON_RANGE,
  type ShotEvent,
  type SwordSwingEvent,
} from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import type { Player } from "../state/Player.js";
import type { StoredInput } from "../types/inputBuffer.js";

const DT = 1 / TICK_RATE;
const GUN_COOLDOWN_SEC = WEAPON_COOLDOWN / 1000;
const SWORD_COOLDOWN_SEC = SWORD_COOLDOWN / 1000;

export function resolveHitscan(
  state: GameState,
  inputs: Map<string, StoredInput>,
  cooldowns: Map<string, number>,
): ShotEvent[] {
  tickCooldowns(cooldowns);
  const shots: ShotEvent[] = [];

  for (const [sessionId, player] of state.players) {
    const input = inputs.get(sessionId);
    if (!input?.isShooting || input.isMelee || input.isHarvesting) {
      continue;
    }
    if ((cooldowns.get(sessionId) ?? 0) > 0) {
      continue;
    }

    const hitId = firstZombieInAim(state, player.x, player.y, player.aim);
    if (hitId) {
      damageZombie(state, player, hitId, WEAPON_DAMAGE);
    }

    cooldowns.set(sessionId, GUN_COOLDOWN_SEC);
    shots.push({ x: player.x, y: player.y, aim: player.aim });
  }

  return shots;
}

export function resolveMelee(
  state: GameState,
  inputs: Map<string, StoredInput>,
  cooldowns: Map<string, number>,
): SwordSwingEvent[] {
  tickCooldowns(cooldowns);
  const swings: SwordSwingEvent[] = [];

  for (const [sessionId, player] of state.players) {
    const input = inputs.get(sessionId);
    if (!input?.isMelee || input.isShooting || input.isHarvesting) {
      continue;
    }
    if ((player.zombiesKilled ?? 0) < SWORD_UNLOCK_KILLS) {
      continue;
    }
    if ((cooldowns.get(sessionId) ?? 0) > 0) {
      continue;
    }

    const hits: string[] = [];
    for (const [id, zombie] of state.zombies) {
      const dx = zombie.x - player.x;
      const dy = zombie.y - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 0 || dist > SWORD_RANGE) {
        continue;
      }
      const angleTo = Math.atan2(dy, dx);
      if (Math.abs(wrapAngle(angleTo - player.aim)) > SWORD_CONE_HALF) {
        continue;
      }
      hits.push(id);
    }
    for (const id of hits) {
      damageZombie(state, player, id, SWORD_DAMAGE);
    }

    cooldowns.set(sessionId, SWORD_COOLDOWN_SEC);
    swings.push({ x: player.x, y: player.y, aim: player.aim });
  }

  return swings;
}

function damageZombie(
  state: GameState,
  player: Player,
  zombieId: string,
  damage: number,
): void {
  const zombie = state.zombies.get(zombieId);
  if (!zombie) {
    return;
  }
  zombie.hp = Math.max(0, zombie.hp - damage);
  if (zombie.hp > 0) {
    return;
  }
  player.zombiesKilled = (player.zombiesKilled ?? 0) + 1;
  state.zombies.delete(zombieId);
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

function tickCooldowns(cooldowns: Map<string, number>): void {
  for (const sessionId of cooldowns.keys()) {
    const remaining = cooldowns.get(sessionId) ?? 0;
    cooldowns.set(sessionId, Math.max(0, remaining - DT));
  }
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
