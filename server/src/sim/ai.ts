import {
  MAP_BOUNDS,
  PLAYER_MAX_HP,
  TICK_RATE,
  ZOMBIE_ATTACK_COOLDOWN,
  ZOMBIE_ATTACK_RANGE,
  ZOMBIE_DAMAGE,
  ZOMBIE_SPEED,
} from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import type { Player } from "../state/Player.js";

const DT = 1 / TICK_RATE;
const ATTACK_COOLDOWN_SEC = ZOMBIE_ATTACK_COOLDOWN / 1000;

export function chaseNearestPlayer(
  state: GameState,
  attackCooldowns: Map<string, number>,
): void {
  pruneMissing(state, attackCooldowns);

  if (state.players.size === 0) {
    return;
  }

  for (const [id, zombie] of state.zombies) {
    const remaining = attackCooldowns.get(id) ?? 0;
    attackCooldowns.set(id, Math.max(0, remaining - DT));

    const target = nearestPlayer(state, zombie.x, zombie.y);
    if (!target) {
      continue;
    }

    const dx = target.x - zombie.x;
    const dy = target.y - zombie.y;
    const length = Math.hypot(dx, dy);

    if (length <= ZOMBIE_ATTACK_RANGE) {
      if ((attackCooldowns.get(id) ?? 0) <= 0) {
        target.hp = Math.max(0, target.hp - ZOMBIE_DAMAGE);
        attackCooldowns.set(id, ATTACK_COOLDOWN_SEC);
      }
      continue;
    }

    if (length === 0) {
      continue;
    }

    zombie.x += (dx / length) * ZOMBIE_SPEED * DT;
    zombie.y += (dy / length) * ZOMBIE_SPEED * DT;
    zombie.x = clamp(zombie.x, MAP_BOUNDS.minX, MAP_BOUNDS.maxX);
    zombie.y = clamp(zombie.y, MAP_BOUNDS.minY, MAP_BOUNDS.maxY);
  }
}

export function respawnDeadPlayers(state: GameState): void {
  for (const player of state.players.values()) {
    if (player.hp > 0) {
      continue;
    }
    player.hp = PLAYER_MAX_HP;
    player.x = MAP_BOUNDS.width / 2;
    player.y = MAP_BOUNDS.height / 2;
  }
}

function nearestPlayer(state: GameState, x: number, y: number): Player | undefined {
  let closest: Player | undefined;
  let closestDistSq = Infinity;
  for (const player of state.players.values()) {
    const distSq = (player.x - x) ** 2 + (player.y - y) ** 2;
    if (distSq < closestDistSq) {
      closestDistSq = distSq;
      closest = player;
    }
  }
  return closest;
}

function pruneMissing(state: GameState, attackCooldowns: Map<string, number>): void {
  for (const id of attackCooldowns.keys()) {
    if (!state.zombies.has(id)) {
      attackCooldowns.delete(id);
    }
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
