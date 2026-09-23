import { GAME_CONFIG, WeaponType, type ShotEvent, type SwordSwingEvent } from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import type { Player } from "../state/Player.js";
import type { StoredInput } from "../types/inputBuffer.js";
import type { SpatialHash } from "./spatialHash.js";

const { axe, bow, sword } = GAME_CONFIG.WEAPONS;
const DT = 1 / GAME_CONFIG.WORLD.TICK_RATE;
const BOW_COOLDOWN_SEC = bow.cooldown / 1000;
const SWORD_COOLDOWN_SEC = sword.cooldown / 1000;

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
    if (!player.bowUnlocked) {
      continue;
    }
    if ((cooldowns.get(sessionId) ?? 0) > 0) {
      continue;
    }

    const hit = firstZombieInAim(state, player.x, player.y, player.aim);
    if (hit) {
      damageZombie(state, player, hit.id, bow.damage, hash);
    }
    const endX = hit ? hit.x : player.x + Math.cos(player.aim) * bow.range;
    const endY = hit ? hit.y : player.y + Math.sin(player.aim) * bow.range;

    cooldowns.set(sessionId, BOW_COOLDOWN_SEC);
    shots.push({ x: player.x, y: player.y, aim: player.aim, endX, endY });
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

    hitZombiesInCone(state, player, sword.range, sword.cone, sword.damage, hash);
    cooldowns.set(sessionId, SWORD_COOLDOWN_SEC);
    swings.push({
      x: player.x,
      y: player.y,
      aim: player.aim,
      weapon: WeaponType.SWORD,
    });
  }

  return swings;
}

export function hitZombiesInCone(
  state: GameState,
  player: Player,
  range: number,
  coneHalf: number,
  damage: number,
  hash: SpatialHash,
): void {
  const hits: string[] = [];
  for (const [id, zombie] of state.zombies) {
    const dx = zombie.x - player.x;
    const dy = zombie.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= 0 || dist > range) {
      continue;
    }
    const angleTo = Math.atan2(dy, dx);
    if (Math.abs(wrapAngle(angleTo - player.aim)) > coneHalf) {
      continue;
    }
    hits.push(id);
  }
  for (const id of hits) {
    damageZombie(state, player, id, damage, hash);
  }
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
): { id: string; x: number; y: number } | undefined {
  let closest: { id: string; x: number; y: number } | undefined;
  let closestDist: number = bow.range;

  for (const [id, zombie] of state.zombies) {
    const dx = zombie.x - originX;
    const dy = zombie.y - originY;
    const dist = Math.hypot(dx, dy);
    if (dist <= 0 || dist > bow.range) {
      continue;
    }
    const angleTo = Math.atan2(dy, dx);
    if (Math.abs(wrapAngle(angleTo - aim)) > bow.cone) {
      continue;
    }
    if (dist < closestDist) {
      closestDist = dist;
      closest = { id, x: zombie.x, y: zombie.y };
    }
  }

  return closest;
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
