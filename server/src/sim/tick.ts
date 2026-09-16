import type { ShotEvent } from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import type { StoredInput } from "../types/inputBuffer.js";
import { chaseNearestPlayer, respawnDeadPlayers } from "./ai.js";
import { applyBuildingPlacement, type BuildingContext } from "./buildings.js";
import { resolveHitscan } from "./combat.js";
import { applyHarvest } from "./harvest.js";
import { applyMovement } from "./movement.js";
import { spawnZombies, type SpawnContext } from "./waves.js";

export function stepSimulation(
  state: GameState,
  inputs: Map<string, StoredInput>,
  spawn: SpawnContext,
  weaponCooldowns: Map<string, number>,
  zombieAttackCooldowns: Map<string, number>,
  harvestCooldowns: Map<string, number>,
  buildings: BuildingContext,
): ShotEvent[] {
  applyMovement(state, inputs);
  applyHarvest(state, inputs, harvestCooldowns);
  applyBuildingPlacement(state, inputs, buildings);
  spawnZombies(state, spawn);
  chaseNearestPlayer(state, zombieAttackCooldowns);
  const shots = resolveHitscan(state, inputs, weaponCooldowns);
  respawnDeadPlayers(state);
  state.tick += 1;
  return shots;
}
