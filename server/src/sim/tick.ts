import type { BuildingRemovedEvent, BoomerExplodeEvent, BoomerFuseEvent, CollectVfxEvent, PlayerDeadEvent, PukeShotEvent, ShotEvent, SwordSwingEvent, TowerShotEvent, ZombieAttackEvent } from "@gunsmash/shared";
import type { GameState } from "../state/GameState.js";
import type { StoredInput } from "../types/inputBuffer.js";
import { applyGodMode } from "./ai.js";
import { collectPlayerDeaths, respawnDeadPlayers } from "./death.js";
import { advanceMatch, matchIsFighting } from "./match.js";
import { applyBuildingPlacement, applyBuildingSell, applyBuildingUpgrade, type BuildingContext } from "./buildings.js";
import { applyGoldIncome, type GoldContext } from "./gold.js";
import type { RegenContext } from "./regen.js";
import { resolveHitscan, resolveMelee } from "./combat.js";
import { applyHarvest } from "./harvest.js";
import { tickConsumables } from "./consumables.js";
import { applyMovement } from "./movement.js";
import { clearTanks, createTankContext, tickTanks, type TankContext } from "./tanks.js";
import { applyPotions } from "./potions.js";
import { SpatialHash } from "./spatialHash.js";
import type { SpawnContext } from "./waves.js";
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
  lastHitBy: Map<string, string>;
  lastHitWeapon: Map<string, string>;
  tanks: TankContext;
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
    lastHitBy: new Map(),
    lastHitWeapon: new Map(),
    tanks: createTankContext(),
  };
}

export function stepSimulation(state: GameState, sim: SimContext): SimEvents {
  const {
    inputs,
    weaponCooldowns,
    meleeCooldowns,
    pendingShots,
    pendingMelee,
    harvestCooldowns,
    potionCooldowns,
    buildings,
    godMode,
    fastMove,
    gold,
    regen,
    hash,
    lastHitBy,
    lastHitWeapon,
    tanks,
  } = sim;
  buildings.removals.length = 0;
  const special = emptySpecialZombieEvents();
  const killCtx = { special, buildings, godMode, regen };
  const fighting = matchIsFighting(state);
  let playerShots: ShotEvent[] = [];
  let swordSwings: SwordSwingEvent[] = [];
  let collectVfx: CollectVfxEvent[] = [];
  let playerDeaths: PlayerDeadEvent[] = [];
  if (fighting) {
    applyMovement(state, inputs, fastMove, hash);
    tickConsumables(state);
    const potionSwings = applyPotions(state, inputs, potionCooldowns);
    const harvest = applyHarvest(state, inputs, harvestCooldowns, hash, killCtx);
    applyBuildingPlacement(state, inputs, buildings);
    applyBuildingSell(state, inputs, buildings);
    applyBuildingUpgrade(state, inputs, buildings);
    applyGoldIncome(state, gold);
    playerShots = resolveHitscan(
      state,
      inputs,
      weaponCooldowns,
      hash,
      special,
      buildings,
      godMode,
      regen,
      pendingShots,
      lastHitBy,
      lastHitWeapon,
      tanks,
    );
    swordSwings = [
      ...harvest.swings,
      ...potionSwings,
      ...resolveMelee(state, inputs, meleeCooldowns, hash, killCtx, pendingMelee, lastHitBy, lastHitWeapon, tanks),
    ];
    collectVfx = harvest.collectVfx;
    const tankShots = tickTanks(state, hash, tanks, godMode, regen, lastHitBy, lastHitWeapon);
    playerShots = playerShots.concat(tankShots);
    playerDeaths = collectPlayerDeaths(state, godMode, lastHitBy, lastHitWeapon);
    respawnDeadPlayers(state, godMode, hash, buildings, lastHitBy, lastHitWeapon);
  } else if (state.tanks.size > 0) {
    clearTanks(state, hash, tanks);
  }
  applyGodMode(state, godMode);
  advanceMatch(state, hash, lastHitBy, lastHitWeapon, tanks);
  return {
    playerShots,
    towerShots: [],
    swordSwings,
    collectVfx,
    pukeShots: [],
    zombieAttacks: [],
    boomerFuses: [],
    boomerExplosions: [],
    baseDestroyed: [],
    playerDeaths,
    buildingRemovals: buildings.removals.slice(),
  };
}
