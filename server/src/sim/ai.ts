import { MAP_BOUNDS, TICK_RATE, ZOMBIE_SPEED } from "@zombs/shared";
import type { GameState } from "../state/GameState.js";

const DT = 1 / TICK_RATE;

export function chaseNearestPlayer(state: GameState): void {
  if (state.players.size === 0) {
    return;
  }

  for (const zombie of state.zombies.values()) {
    const target = nearestPlayer(state, zombie.x, zombie.y);
    if (!target) {
      continue;
    }

    const dx = target.x - zombie.x;
    const dy = target.y - zombie.y;
    const length = Math.hypot(dx, dy);
    if (length === 0) {
      continue;
    }

    zombie.x += (dx / length) * ZOMBIE_SPEED * DT;
    zombie.y += (dy / length) * ZOMBIE_SPEED * DT;
    zombie.x = clamp(zombie.x, MAP_BOUNDS.minX, MAP_BOUNDS.maxX);
    zombie.y = clamp(zombie.y, MAP_BOUNDS.minY, MAP_BOUNDS.maxY);
  }
}

function nearestPlayer(state: GameState, x: number, y: number) {
  let closest: { x: number; y: number } | undefined;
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

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
