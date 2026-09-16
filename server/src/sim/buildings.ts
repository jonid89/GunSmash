import {
  BUILDING_CATALOG,
  BuildingType,
  MAP_BOUNDS,
  clampToMap,
  isBuildingType,
  snapToGrid,
} from "@zombs/shared";
import { Building } from "../state/Building.js";
import type { GameState } from "../state/GameState.js";
import type { StoredInput } from "../types/inputBuffer.js";

export type BuildingContext = {
  nextBuildingId: number;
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
    const stats = BUILDING_CATALOG[intent.type];
    const grid = snapToGrid(intent.x, intent.y);
    const snapped = clampToMap(grid.x, grid.y);
    if (
      snapped.x < MAP_BOUNDS.minX ||
      snapped.y < MAP_BOUNDS.minY ||
      snapped.x > MAP_BOUNDS.maxX ||
      snapped.y > MAP_BOUNDS.maxY
    ) {
      continue;
    }
    if (cellOccupied(state, snapped.x, snapped.y)) {
      continue;
    }
    if (countOwned(state, sessionId, intent.type) >= stats.maxPerPlayer) {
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
    building.ownerId = sessionId;
    state.buildings.set(id, building);
  }
}

function cellOccupied(state: GameState, x: number, y: number): boolean {
  for (const building of state.buildings.values()) {
    if (building.x === x && building.y === y) {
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
