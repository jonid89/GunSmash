import type { BuildingRemovedEvent, BoomerExplodeEvent, BoomerFuseEvent, CollectVfxEvent, PlayerDeadEvent, PukeShotEvent, ShotEvent, SwordSwingEvent, TowerShotEvent, ZombieAttackEvent } from "@gunsmash/shared";
import type { GameState } from "../state/GameState.js";
import type { StoredInput } from "../types/inputBuffer.js";
import { applyGodMode, chaseNearestPlayer } from "./ai.js";
import { collectPlayerDeaths, respawnDeadPlayers } from "./death.js";
import { applyBuildingPlacement, applyBuildingSell, applyBuildingUpgrade, type BuildingContext } from "./buildings.js";
import { applyGoldIncome, type GoldContext } from "./gold.js";
import { applyHealthRegen, type RegenContext } from "./regen.js";
import { resolveHitscan, resolveMelee } from "./combat.js";
import { applyHarvest } from "./harvest.js";
import { applyMovement } from "./movement.js";
import { applyPotions } from "./potions.js";
import { SpatialHash } from "./spatialHash.js";
import { resolveTowers } from "./towers.js";
import { advanceWavePhase, spawnZombies, type SpawnContext } from "./waves.js";
import { emptySpecialZombieEvents } from "./zombieSpecial.js";

export type SimContext = {
  inputs: Map<string, StoredInput>;
  spawn: SpawnContext;
  weaponCooldowns: Map<string, number>;
  meleeCooldowns: Map<string, number>;
  pendingShots: Set<string>;
  pendingMelee: Set<string>;
  zombieAttackCooldowns: Map<string, number>;
  harvestCooldowns: Map<string, number>;
  potionCooldowns: Map<string, number>;
  buildings: BuildingContext;
  towerCooldowns: Map<string, number>;
  godMode: Set<string>;
  fastMove: Set<string>;
  gold: GoldContext;
  regen: RegenContext;
  hash: SpatialHash;
  boomerFuses: Map<string, number>;
};

export type SimEvents = {
  playerShots: ShotEvent[];
  towerShots: TowerShotEvent[];
  swordSwings: SwordSwingEvent[];
  collectVfx: CollectVfxEvent[];
  pukeShots: PukeShotEvent[];
  zombieAttacks: ZombieAttackEvent[];
  boomerFuses: BoomerFuseEvent[];
  boomerExplosions: BoomerExplodeEvent[];
  baseDestroyed: string[];
  playerDeaths: PlayerDeadEvent[];
  buildingRemovals: BuildingRemovedEvent[];
};

export function createSimContext(): SimContext {
  const hash = new SpatialHash();
  const spawn: SpawnContext = {
    nextZombieId: 0,
    cooldownByParty: new Map(),
    bossesForWaveByParty: new Map(),
    spawnedThisNightByParty: new Map(),
    spawnSiteByParty: new Map(),
  };
  const boomerFuses = new Map<string, number>();
  return {
    inputs: new Map(),
    spawn,
    weaponCooldowns: new Map(),
    meleeCooldowns: new Map(),
    pendingShots: new Set(),
    pendingMelee: new Set(),
    zombieAttackCooldowns: new Map(),
    harvestCooldowns: new Map(),
    potionCooldowns: new Map(),
    buildings: {
      nextBuildingId: 0,
      removals: [],
      hash,
      spawn,
      boomerFuses,
      tarPitCount: 0,
    },
    towerCooldowns: new Map(),
    godMode: new Set(),
    fastMove: new Set(),
    gold: { accumulator: 0, connectedIds: new Set() },
    regen: { accumulator: 0, lastHitRemaining: new Map() },
    hash,
    boomerFuses,
  };
}

export function stepSimulation(state: GameState, sim: SimContext): SimEvents {
  const {
    inputs,
    spawn,
    weaponCooldowns,
    meleeCooldowns,
    pendingShots,
    pendingMelee,
    zombieAttackCooldowns,
    harvestCooldowns,
    potionCooldowns,
    buildings,
    towerCooldowns,
    godMode,
    fastMove,
    gold,
    regen,
    hash,
    boomerFuses,
  } = sim;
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
  advanceWavePhase(state, spawn);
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
    pendingShots,
  );
  const swordSwings = [
    ...harvest.swings,
    ...potionSwings,
    ...resolveMelee(state, inputs, meleeCooldowns, hash, killCtx, pendingMelee),
  ];
  const towerShots = resolveTowers(state, towerCooldowns, hash, killCtx);
  applyHealthRegen(state, regen);
  const playerDeaths = collectPlayerDeaths(state, godMode);
  const deathWipes = respawnDeadPlayers(state, godMode, hash, buildings);
  applyGodMode(state, godMode);
  return {
    playerShots,
    towerShots,
    swordSwings,
    collectVfx: harvest.collectVfx,
    pukeShots: special.pukeShots,
    zombieAttacks: special.meleeAttacks,
    boomerFuses: special.boomerFuses,
    boomerExplosions: special.boomerExplosions,
    baseDestroyed: [...baseDestroyed, ...deathWipes],
    playerDeaths,
    buildingRemovals: buildings.removals.slice(),
  };
}
