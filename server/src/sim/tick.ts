import type { BuildingRemovedEvent, BoomerExplodeEvent, BoomerFuseEvent, CollectVfxEvent, PlayerDeadEvent, PukeShotEvent, ShotEvent, SwordSwingEvent, TowerShotEvent } from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import type { StoredInput } from "../types/inputBuffer.js";
import { applyGodMode, chaseNearestPlayer, respawnDeadPlayers } from "./ai.js";
import { applyBuildingPlacement, applyBuildingSell, applyBuildingUpgrade, type BuildingContext } from "./buildings.js";
import { applyGoldIncome, type GoldContext } from "./gold.js";
import { applyHealthRegen, type RegenContext } from "./regen.js";
import { resolveHitscan, resolveMelee } from "./combat.js";
import { applyHarvest } from "./harvest.js";
import { applyMovement } from "./movement.js";
import { applyPotions } from "./potions.js";
import type { SpatialHash } from "./spatialHash.js";
import { resolveTowers } from "./towers.js";
import { advanceWavePhase, spawnZombies, type SpawnContext } from "./waves.js";
import { emptySpecialZombieEvents } from "./zombieSpecial.js";

export type SimEvents = {
  playerShots: ShotEvent[];
  towerShots: TowerShotEvent[];
  swordSwings: SwordSwingEvent[];
  collectVfx: CollectVfxEvent[];
  pukeShots: PukeShotEvent[];
  boomerFuses: BoomerFuseEvent[];
  boomerExplosions: BoomerExplodeEvent[];
  baseDestroyed: string[];
  playerDeaths: PlayerDeadEvent[];
  buildingRemovals: BuildingRemovedEvent[];
};

export function stepSimulation(
  state: GameState,
  inputs: Map<string, StoredInput>,
  spawn: SpawnContext,
  weaponCooldowns: Map<string, number>,
  meleeCooldowns: Map<string, number>,
  zombieAttackCooldowns: Map<string, number>,
  harvestCooldowns: Map<string, number>,
  potionCooldowns: Map<string, number>,
  buildings: BuildingContext,
  towerCooldowns: Map<string, number>,
  godMode: Set<string>,
  fastMove: Set<string>,
  gold: GoldContext,
  regen: RegenContext,
  hash: SpatialHash,
  boomerFuses: Map<string, number>,
): SimEvents {
  buildings.removals.length = 0;
  const special = emptySpecialZombieEvents();
  const killCtx = { special, buildings, godMode, regen };
  applyMovement(state, inputs, fastMove, hash);
  const potionSwings = applyPotions(state, inputs, potionCooldowns);
  const harvest = applyHarvest(state, inputs, harvestCooldowns, hash, killCtx);
  applyBuildingPlacement(state, inputs, buildings);
  applyBuildingSell(state, inputs, buildings);
  applyBuildingUpgrade(state, inputs, buildings);
  applyGoldIncome(state, gold);
  advanceWavePhase(state);
  spawnZombies(state, spawn, hash);
  const baseDestroyed = chaseNearestPlayer(
    state,
    zombieAttackCooldowns,
    godMode,
    regen,
    buildings,
    hash,
    special,
    boomerFuses,
  );
  const playerShots = resolveHitscan(
    state,
    inputs,
    weaponCooldowns,
    hash,
    special,
    buildings,
    godMode,
    regen,
  );
  const swordSwings = [
    ...harvest.swings,
    ...potionSwings,
    ...resolveMelee(state, inputs, meleeCooldowns, hash, killCtx),
  ];
  const towerShots = resolveTowers(state, towerCooldowns, hash, killCtx);
  applyHealthRegen(state, regen);
  const playerDeaths = collectPlayerDeaths(state, godMode);
  respawnDeadPlayers(state, godMode, hash);
  applyGodMode(state, godMode);
  return {
    playerShots,
    towerShots,
    swordSwings,
    collectVfx: harvest.collectVfx,
    pukeShots: special.pukeShots,
    boomerFuses: special.boomerFuses,
    boomerExplosions: special.boomerExplosions,
    baseDestroyed,
    playerDeaths,
    buildingRemovals: buildings.removals.slice(),
  };
}

function collectPlayerDeaths(
  state: GameState,
  godMode: Set<string>,
): PlayerDeadEvent[] {
  const deaths: PlayerDeadEvent[] = [];
  for (const [sessionId, player] of state.players) {
    if (godMode.has(sessionId) || player.hp > 0) {
      continue;
    }
    deaths.push({ sessionId, x: player.x, y: player.y });
  }
  return deaths;
}
