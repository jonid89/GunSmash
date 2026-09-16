import { MAP_BOUNDS, ZOMBIE_MAX_HP } from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import { Zombie } from "../state/Zombie.js";

export const MAX_ALIVE_ZOMBIES = 5;

export type SpawnContext = {
  nextZombieId: number;
};

export function spawnZombies(state: GameState, ctx: SpawnContext): void {
  if (state.zombies.size >= MAX_ALIVE_ZOMBIES) {
    return;
  }

  const id = `z_${ctx.nextZombieId}`;
  ctx.nextZombieId += 1;

  const zombie = new Zombie();
  zombie.id = id;
  zombie.x = randomInRange(MAP_BOUNDS.minX, MAP_BOUNDS.maxX);
  zombie.y = randomInRange(MAP_BOUNDS.minY, MAP_BOUNDS.maxY);
  zombie.hp = ZOMBIE_MAX_HP;
  state.zombies.set(id, zombie);
}

function randomInRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}
