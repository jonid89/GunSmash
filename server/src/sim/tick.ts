import type { CollectVfxEvent, ShotEvent, SwordSwingEvent, TowerShotEvent } from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import type { StoredInput } from "../types/inputBuffer.js";
import { applyGodMode, chaseNearestPlayer, respawnDeadPlayers } from "./ai.js";
import { applyBuildingPlacement, applyBuildingSell, applyBuildingUpgrade, type BuildingContext } from "./buildings.js";
import { applyGoldIncome, type GoldContext } from "./gold.js";
import { applyHealthRegen, type RegenContext } from "./regen.js";
import { resolveHitscan, resolveMelee } from "./combat.js";
import { applyHarvest } from "./harvest.js";
import { applyMovement } from "./movement.js";
import { resolveTowers } from "./towers.js";
import { advanceWavePhase, spawnZombies, type SpawnContext } from "./waves.js";

export type SimEvents = {
  playerShots: ShotEvent[];
  towerShots: TowerShotEvent[];
  swordSwings: SwordSwingEvent[];
  collectVfx: CollectVfxEvent[];
  baseDestroyed: string[];
};

export function stepSimulation(
  state: GameState,
  inputs: Map<string, StoredInput>,
  spawn: SpawnContext,
  weaponCooldowns: Map<string, number>,
  meleeCooldowns: Map<string, number>,
  zombieAttackCooldowns: Map<string, number>,
  harvestCooldowns: Map<string, number>,
  buildings: BuildingContext,
  towerCooldowns: Map<string, number>,
  godMode: Set<string>,
  fastMove: Set<string>,
  gold: GoldContext,
  regen: RegenContext,
): SimEvents {
  applyMovement(state, inputs, fastMove);
  const collectVfx = applyHarvest(state, inputs, harvestCooldowns);
  applyBuildingPlacement(state, inputs, buildings);
  applyBuildingSell(state, inputs);
  applyBuildingUpgrade(state, inputs);
  applyGoldIncome(state, gold);
  advanceWavePhase(state);
  spawnZombies(state, spawn);
  const baseDestroyed = chaseNearestPlayer(state, zombieAttackCooldowns, godMode, regen);
  const playerShots = resolveHitscan(state, inputs, weaponCooldowns);
  const swordSwings = resolveMelee(state, inputs, meleeCooldowns);
  const towerShots = resolveTowers(state, towerCooldowns);
  applyHealthRegen(state, regen);
  respawnDeadPlayers(state, godMode);
  applyGodMode(state, godMode);
  state.tick += 1;
  return { playerShots, towerShots, swordSwings, collectVfx, baseDestroyed };
}
