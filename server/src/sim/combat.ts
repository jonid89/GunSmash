import { GAME_CONFIG, type ShotEvent, type SwordSwingEvent } from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import type { Player } from "../state/Player.js";
import type { StoredInput } from "../types/inputBuffer.js";
import type { SpatialHash } from "./spatialHash.js";

const { GUN, SWORD } = GAME_CONFIG.WEAPONS;
const DT = 1 / GAME_CONFIG.WORLD.TICK_RATE;
const GUN_COOLDOWN_SEC = GUN.COOLDOWN_MS / 1000;
const SWORD_COOLDOWN_SEC = SWORD.COOLDOWN_MS / 1000;

export function resolveHitscan(
  state: GameState,
  inputs: Map<string, StoredInput>,
  cooldowns: Map<string, number>,
  hash: SpatialHash,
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
      damageZombie(state, player, hitId, GUN.DAMAGE, hash);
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
  hash: SpatialHash,
): SwordSwingEvent[] {
  tickCooldowns(cooldowns);
  const swings: SwordSwingEvent[] = [];

  for (const [sessionId, player] of state.players) {
    const input = inputs.get(sessionId);
    if (!input?.isMelee || input.isShooting || input.isHarvesting) {
      continue;
    }
    if (!player.swordUnlocked) {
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
      if (dist <= 0 || dist > SWORD.RANGE) {
        continue;
      }
      const angleTo = Math.atan2(dy, dx);
      if (Math.abs(wrapAngle(angleTo - player.aim)) > SWORD.CONE_HALF) {
        continue;
      }
      hits.push(id);
    }
    for (const id of hits) {
      damageZombie(state, player, id, SWORD.DAMAGE, hash);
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
  hash: SpatialHash,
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
  hash.remove(zombieId);
}

function firstZombieInAim(
  state: GameState,
  originX: number,
  originY: number,
  aim: number,
): string | undefined {
  let closestId: string | undefined;
  let closestDist: number = GUN.RANGE;

  for (const [id, zombie] of state.zombies) {
    const dx = zombie.x - originX;
    const dy = zombie.y - originY;
    const dist = Math.hypot(dx, dy);
    if (dist <= 0 || dist > GUN.RANGE) {
      continue;
    }
    const angleTo = Math.atan2(dy, dx);
    if (Math.abs(wrapAngle(angleTo - aim)) > GUN.CONE_HALF) {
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
