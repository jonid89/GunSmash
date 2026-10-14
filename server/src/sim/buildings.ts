import {
  BuildingType,
  GAME_CONFIG,
  MAX_RESOURCE_EXTENT,
  buildingDef,
  buildingLevelAt,
  buildingLevelStats,
  buildingOccupiesCell,
  clampToMap,
  isBuildingType,
  isCombatTower,
  isInsideBuildableMap,
  isInsideStashBuildArea,
  nextBuildingLevel,
  playerExtent,
  playerOccupiesCell,
  resourceOccupiesCell,
  snapToGrid,
  zombieExtentMax,
  zombieOccupiesCell,
  type BuildingRemovedEvent,
} from "@zombs/shared";
import { addPartyQuestProgress } from "./partyQuests.js";
import { Building } from "../state/Building.js";
import type { GameState } from "../state/GameState.js";
import type { StoredInput } from "../types/inputBuffer.js";
import type { SpatialHash } from "./spatialHash.js";
import type { SpawnContext } from "./waves.js";

export type BuildingContext = {
  nextBuildingId: number;
  removals: BuildingRemovedEvent[];
  hash: SpatialHash;
  spawn: SpawnContext;
  boomerFuses: Map<string, number>;
};

const BUILD_REACH = 300;

export function applyBuildingPlacement(
  state: GameState,
  inputs: Map<string, StoredInput>,
  ctx: BuildingContext,
): void {
  for (const [sessionId, player] of state.players) {
    const input = inputs.get(sessionId);
    const intent = input?.buildIntent;
    if (player.isDead || player.hp <= 0 || !input || !intent) {
      continue;
    }
    delete input.buildIntent;

    if (!isBuildingType(intent.type)) {
      continue;
    }
    const def = buildingDef(intent.type);
    const stats = buildingLevelAt(intent.type, 1);
    const grid = snapToGrid(intent.x, intent.y);
    const snapped = clampToMap(grid.x, grid.y);
    if (!isInsideBuildableMap(snapped.x, snapped.y)) {
      continue;
    }
    if (!withinReach(player.x, player.y, snapped.x, snapped.y)) {
      continue;
    }
    if (cellOccupied(state, ctx.hash, snapped.x, snapped.y)) {
      continue;
    }
    const partyId = player.partyId || sessionId;
    if (countPartyBuildings(state, partyId, intent.type) >= def.limit) {
      continue;
    }
    if (insideOtherPartyStash(state, snapped.x, snapped.y, partyId)) {
      continue;
    }
    if (intent.type !== BuildingType.STASH) {
      const stash = findPartyStash(state, partyId);
      if (!stash || !isInsideStashBuildArea(snapped.x, snapped.y, stash.x, stash.y)) {
        continue;
      }
    }
    if (
      !stats ||
      player.wood < stats.wood ||
      player.stone < stats.stone ||
      player.gold < stats.gold
    ) {
      continue;
    }

    player.wood -= stats.wood;
    player.stone -= stats.stone;
    player.gold -= stats.gold;

    const id = `b_${ctx.nextBuildingId}`;
    ctx.nextBuildingId += 1;
    const building = new Building();
    building.id = id;
    building.type = intent.type;
    building.x = snapped.x;
    building.y = snapped.y;
    building.hp = stats.maxHp;
    building.level = 1;
    building.ownerId = sessionId;
    building.partyId = partyId;
    state.buildings.set(id, building);
    ctx.hash.insertBuilding(id, building.x, building.y, partyId);
    if (isCombatTower(intent.type)) {
      player.lifetimeTowersBuilt = Math.min(0xffffffff, (player.lifetimeTowersBuilt ?? 0) + 1);
    }
  }
}

export function applyBuildingSell(
  state: GameState,
  inputs: Map<string, StoredInput>,
  ctx: BuildingContext,
): void {
  for (const [sessionId, player] of state.players) {
    const input = inputs.get(sessionId);
    const intent = input?.sellIntent;
    if (player.isDead || player.hp <= 0 || !input || !intent) {
      continue;
    }
    delete input.sellIntent;

    const grid = snapToGrid(intent.x, intent.y);
    const snapped = clampToMap(grid.x, grid.y);
    const match = findBuildingAt(state, ctx.hash, snapped.x, snapped.y);
    if (!match) {
      continue;
    }
    if (!withinReach(player.x, player.y, match.building.x, match.building.y)) {
      continue;
    }
    if (!buildingOwnedByParty(match.building, player.partyId || sessionId)) {
      continue;
    }
    if (match.building.type === BuildingType.STASH) {
      continue;
    }

    const stats = buildingLevelStats(match.building.type, match.building.level);
    const refund = GAME_CONFIG.BUILDINGS.SELL_REFUND;
    player.wood += Math.floor(stats.wood * refund);
    player.stone += Math.floor(stats.stone * refund);
    player.gold += Math.floor(stats.gold * refund);
    state.buildings.delete(match.id);
    ctx.hash.remove(match.id);
    ctx.removals.push({
      reason: "sold",
      x: match.building.x,
      y: match.building.y,
      sessionId,
    });
  }
}

export function applyBuildingUpgrade(
  state: GameState,
  inputs: Map<string, StoredInput>,
  ctx: BuildingContext,
): void {
  for (const [sessionId, player] of state.players) {
    const input = inputs.get(sessionId);
    const intent = input?.upgradeIntent;
    if (player.isDead || player.hp <= 0 || !input || !intent) {
      continue;
    }
    delete input.upgradeIntent;

    const grid = snapToGrid(intent.x, intent.y);
    const snapped = clampToMap(grid.x, grid.y);
    const match = findBuildingAt(state, ctx.hash, snapped.x, snapped.y);
    if (!match) {
      continue;
    }
    if (!withinReach(player.x, player.y, match.building.x, match.building.y)) {
      continue;
    }
    if (!buildingOwnedByParty(match.building, player.partyId || sessionId)) {
      continue;
    }
    const next = nextBuildingLevel(match.building.type, match.building.level);
    if (!next) {
      continue;
    }
    if (
      match.building.type !== BuildingType.STASH &&
      next.level > partyStashLevel(state, player.partyId || sessionId)
    ) {
      continue;
    }
    if (
      player.wood < next.stats.wood ||
      player.stone < next.stats.stone ||
      player.gold < next.stats.gold
    ) {
      continue;
    }
    player.wood -= next.stats.wood;
    player.stone -= next.stats.stone;
    player.gold -= next.stats.gold;
    match.building.level = next.level;
    match.building.hp = next.stats.maxHp;
    if (isCombatTower(match.building.type)) {
      player.lifetimeTowersUpgraded = Math.min(0xffffffff, (player.lifetimeTowersUpgraded ?? 0) + 1);
      addPartyQuestProgress(state, player, "upgrade_towers", 1);
    }
  }
}

export function destroyDeadBuilding(
  state: GameState,
  buildingId: string,
  ctx?: BuildingContext,
): string | undefined {
  const building = state.buildings.get(buildingId);
  if (!building || building.hp > 0) {
    return undefined;
  }

  if (building.type !== BuildingType.STASH) {
    state.buildings.delete(buildingId);
    ctx?.hash.remove(buildingId);
    ctx?.removals.push({ reason: "destroyed", x: building.x, y: building.y });
    return undefined;
  }

  const partyId = building.partyId || building.ownerId;
  const toRemove: { id: string; x: number; y: number }[] = [];
  for (const [id, owned] of state.buildings) {
    if (buildingOwnedByParty(owned, partyId)) {
      toRemove.push({ id, x: owned.x, y: owned.y });
    }
  }
  for (const item of toRemove) {
    state.buildings.delete(item.id);
    ctx?.hash.remove(item.id);
    ctx?.removals.push({ reason: "destroyed", x: item.x, y: item.y });
  }
  wipePartyDefense(state, partyId, ctx);
  return partyId;
}

function findBuildingAt(
  state: GameState,
  hash: SpatialHash,
  x: number,
  y: number,
): { id: string; building: Building } | undefined {
  for (const id of hash.nearbyBuildingIds(x, y, GAME_CONFIG.WORLD.GRID_SIZE / 2)) {
    const building = state.buildings.get(id);
    if (building && buildingOccupiesCell(x, y, building.x, building.y)) {
      return { id, building };
    }
  }
  return undefined;
}

function cellOccupied(state: GameState, hash: SpatialHash, x: number, y: number): boolean {
  if (findBuildingAt(state, hash, x, y)) {
    return true;
  }
  return resourceBlocksCell(state, hash, x, y) || actorBlocksCell(state, hash, x, y);
}

function actorBlocksCell(state: GameState, hash: SpatialHash, x: number, y: number): boolean {
  const reach = GAME_CONFIG.WORLD.GRID_SIZE + Math.max(playerExtent(), zombieExtentMax());
  for (const id of hash.nearbyPlayerIds(x, y, reach)) {
    const player = state.players.get(id);
    if (player && playerOccupiesCell(x, y, player)) {
      return true;
    }
  }
  for (const id of hash.nearbyZombieIds(x, y, reach)) {
    const zombie = state.zombies.get(id);
    if (zombie && zombieOccupiesCell(x, y, zombie)) {
      return true;
    }
  }
  return false;
}

function resourceBlocksCell(state: GameState, hash: SpatialHash, x: number, y: number): boolean {
  for (const id of hash.nearbyResourceIds(x, y, GAME_CONFIG.WORLD.GRID_SIZE + MAX_RESOURCE_EXTENT)) {
    const node = state.resources.get(id);
    if (node && resourceOccupiesCell(x, y, node)) {
      return true;
    }
  }
  return false;
}

export function removePartyBuildings(state: GameState, partyId: string, ctx?: BuildingContext): void {
  if (!partyId) {
    return;
  }
  const toRemove: { id: string; x: number; y: number }[] = [];
  for (const [id, owned] of state.buildings) {
    if (buildingOwnedByParty(owned, partyId)) {
      toRemove.push({ id, x: owned.x, y: owned.y });
    }
  }
  for (const item of toRemove) {
    state.buildings.delete(item.id);
    ctx?.hash.remove(item.id);
    ctx?.removals.push({ reason: "destroyed", x: item.x, y: item.y });
  }
  wipePartyDefense(state, partyId, ctx);
}

export function partyHasMembers(state: GameState, partyId: string): boolean {
  if (!partyId) {
    return false;
  }
  for (const player of state.players.values()) {
    if (player.partyId === partyId) {
      return true;
    }
  }
  return false;
}

function wipePartyDefense(state: GameState, partyId: string, ctx?: BuildingContext): void {
  if (!partyId || !ctx) {
    return;
  }
  const ids: string[] = [];
  state.zombies.forEach((zombie, id) => {
    if (zombie.partyId === partyId) {
      ids.push(id);
    }
  });
  for (const id of ids) {
    state.zombies.delete(id);
    ctx.hash.remove(id);
    ctx.boomerFuses.delete(id);
  }
  ctx.spawn.cooldownByParty.delete(partyId);
  ctx.spawn.bossesForWaveByParty.delete(partyId);
  const party = state.parties.get(partyId);
  if (!party) {
    return;
  }
  party.waveIndex = 1;
  party.wavePhase = GAME_CONFIG.WAVES.PHASE_DAY;
  party.phaseEndTime = Date.now() + GAME_CONFIG.WAVES.DAY_DURATION_MS;
}

export function findPartyStash(state: GameState, partyId: string): Building | undefined {
  for (const building of state.buildings.values()) {
    if (building.type === BuildingType.STASH && buildingOwnedByParty(building, partyId)) {
      return building;
    }
  }
  return undefined;
}

export function ownerStashLevel(state: GameState, sessionId: string): number {
  const player = state.players.get(sessionId);
  return partyStashLevel(state, player?.partyId || sessionId);
}

function partyStashLevel(state: GameState, partyId: string): number {
  let level = 0;
  for (const building of state.buildings.values()) {
    if (building.type === BuildingType.STASH && buildingOwnedByParty(building, partyId)) {
      level = Math.max(level, building.level ?? 1);
    }
  }
  return level;
}

function countPartyBuildings(state: GameState, partyId: string, type: BuildingType): number {
  let count = 0;
  for (const building of state.buildings.values()) {
    if (building.type === type && buildingOwnedByParty(building, partyId)) {
      count += 1;
    }
  }
  return count;
}

function insideOtherPartyStash(state: GameState, x: number, y: number, partyId: string): boolean {
  for (const building of state.buildings.values()) {
    if (building.type !== BuildingType.STASH || buildingOwnedByParty(building, partyId)) {
      continue;
    }
    if (isInsideStashBuildArea(x, y, building.x, building.y)) {
      return true;
    }
  }
  return false;
}

function withinReach(px: number, py: number, tx: number, ty: number): boolean {
  return Math.hypot(px - tx, py - ty) <= BUILD_REACH;
}

function buildingOwnedByParty(
  building: { partyId?: string; ownerId?: string },
  partyId: string,
): boolean {
  if (building.partyId) {
    return building.partyId === partyId;
  }
  return building.ownerId === partyId;
}
