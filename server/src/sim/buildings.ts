import {
  BuildingType,
  GAME_CONFIG,
  ResourceType,
  aabbFromCenter,
  aabbsOverlap,
  buildingDef,
  buildingLevelStats,
  circleOverlapsAabb,
  clampToMap,
  isBuildingType,
  snapToGrid,
  type BuildingRemovedEvent,
} from "@zombs/shared";
import { Building } from "../state/Building.js";
import type { GameState } from "../state/GameState.js";
import type { StoredInput } from "../types/inputBuffer.js";

export type BuildingContext = {
  nextBuildingId: number;
  removals: BuildingRemovedEvent[];
};

export function applyBuildingPlacement(
  state: GameState,
  inputs: Map<string, StoredInput>,
  ctx: BuildingContext,
): void {
  for (const [sessionId, player] of state.players) {
    const input = inputs.get(sessionId);
    const intent = input?.buildIntent;
    if (!input || !intent) {
      continue;
    }
    delete input.buildIntent;

    if (!isBuildingType(intent.type)) {
      continue;
    }
    const def = buildingDef(intent.type);
    const stats = def.levels[1];
    const grid = snapToGrid(intent.x, intent.y);
    const snapped = clampToMap(grid.x, grid.y);
    const map = GAME_CONFIG.WORLD.MAP;
    if (
      snapped.x < map.minX ||
      snapped.y < map.minY ||
      snapped.x > map.maxX ||
      snapped.y > map.maxY
    ) {
      continue;
    }
    if (cellOccupied(state, snapped.x, snapped.y)) {
      continue;
    }
    if (countOwned(state, sessionId, intent.type) >= def.maxPerPlayer) {
      continue;
    }
    if (player.wood < stats.wood || player.stone < stats.stone) {
      continue;
    }

    player.wood -= stats.wood;
    player.stone -= stats.stone;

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
    state.buildings.set(id, building);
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
    if (!input || !intent) {
      continue;
    }
    delete input.sellIntent;

    const grid = snapToGrid(intent.x, intent.y);
    const snapped = clampToMap(grid.x, grid.y);
    const match = findBuildingAt(state, snapped.x, snapped.y);
    if (!match) {
      continue;
    }
    if (match.building.ownerId !== sessionId) {
      continue;
    }
    if (match.building.type === BuildingType.STASH) {
      continue;
    }
    if (
      match.building.type !== BuildingType.WALL &&
      match.building.type !== BuildingType.TOWER
    ) {
      continue;
    }

    const stats = buildingLevelStats(match.building.type, match.building.level);
    player.wood += Math.floor(stats.wood * GAME_CONFIG.BUILDINGS.SELL_REFUND);
    player.stone += Math.floor(stats.stone * GAME_CONFIG.BUILDINGS.SELL_REFUND);
    state.buildings.delete(match.id);
    ctx.removals.push({ reason: "sold" });
  }
}

export function applyBuildingUpgrade(
  state: GameState,
  inputs: Map<string, StoredInput>,
): void {
  for (const [sessionId, player] of state.players) {
    const input = inputs.get(sessionId);
    const intent = input?.upgradeIntent;
    if (!input || !intent) {
      continue;
    }
    delete input.upgradeIntent;

    const grid = snapToGrid(intent.x, intent.y);
    const snapped = clampToMap(grid.x, grid.y);
    const match = findBuildingAt(state, snapped.x, snapped.y);
    if (!match) {
      continue;
    }
    if (match.building.ownerId !== sessionId) {
      continue;
    }
    if (
      match.building.type !== BuildingType.WALL &&
      match.building.type !== BuildingType.TOWER
    ) {
      continue;
    }
    if (match.building.level !== 1) {
      continue;
    }
    const next = buildingLevelStats(match.building.type, 2);
    if (player.wood < next.wood || player.stone < next.stone) {
      continue;
    }
    player.wood -= next.wood;
    player.stone -= next.stone;
    match.building.level = 2;
    match.building.hp = next.maxHp;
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
    ctx?.removals.push({ reason: "destroyed" });
    return undefined;
  }

  const ownerId = building.ownerId;
  const toRemove: string[] = [];
  for (const [id, owned] of state.buildings) {
    if (owned.ownerId === ownerId) {
      toRemove.push(id);
    }
  }
  for (const id of toRemove) {
    state.buildings.delete(id);
    ctx?.removals.push({ reason: "destroyed" });
  }
  return ownerId;
}

function findBuildingAt(
  state: GameState,
  x: number,
  y: number,
): { id: string; building: Building } | undefined {
  for (const [id, building] of state.buildings) {
    if (building.x === x && building.y === y) {
      return { id, building };
    }
  }
  return undefined;
}

function cellOccupied(state: GameState, x: number, y: number): boolean {
  for (const building of state.buildings.values()) {
    if (building.x === x && building.y === y) {
      return true;
    }
  }
  return resourceBlocksCell(state, x, y) || actorBlocksCell(state, x, y);
}

function actorBlocksCell(state: GameState, x: number, y: number): boolean {
  const cell = aabbFromCenter(x, y, GAME_CONFIG.WORLD.GRID_SIZE);
  const playerR = GAME_CONFIG.PLAYER.RADIUS;
  const zombieR = GAME_CONFIG.ZOMBIES.RADIUS;
  for (const player of state.players.values()) {
    if (player.hp <= 0) {
      continue;
    }
    if (circleOverlapsAabb({ x: player.x, y: player.y, radius: playerR }, cell)) {
      return true;
    }
  }
  for (const zombie of state.zombies.values()) {
    if (circleOverlapsAabb({ x: zombie.x, y: zombie.y, radius: zombieR }, cell)) {
      return true;
    }
  }
  return false;
}

function resourceBlocksCell(state: GameState, x: number, y: number): boolean {
  const cell = aabbFromCenter(x, y, GAME_CONFIG.WORLD.GRID_SIZE);
  for (const node of state.resources.values()) {
    if (node.type === ResourceType.WOOD) {
      if (
        circleOverlapsAabb(
          { x: node.x, y: node.y, radius: GAME_CONFIG.RESOURCES.TREE_RADIUS },
          cell,
        )
      ) {
        return true;
      }
      continue;
    }
    const rock = aabbFromCenter(node.x, node.y, GAME_CONFIG.RESOURCES.ROCK_SIZE);
    if (aabbsOverlap(cell, rock)) {
      return true;
    }
  }
  return false;
}

function countOwned(state: GameState, ownerId: string, type: BuildingType): number {
  let count = 0;
  for (const building of state.buildings.values()) {
    if (building.ownerId === ownerId && building.type === type) {
      count += 1;
    }
  }
  return count;
}
