import {
  BuildingType,
  buildingCells,
  buildingLevelAt,
  buildingLimit,
  buildingOccupiesCell,
  isBuildingType,
  isInsideBuildableMap,
  isInsideCastleBuildArea,
  playerOccupiesCell,
  resourceOccupiesCell,
  zombieOccupiesCell,
} from "@nomadfort/shared";
import type { Room } from "@colyseus/sdk";
import { isLocalPartyBuilding } from "../net/party";
import { forEachMap } from "../net/schemaMaps";

export function canPlaceBuildingAt(room: Room, type: string, x: number, y: number): boolean {
  return canPreviewPlace(room, type, x, y, localCastle(room));
}

export function placeFailReason(room: Room, type: string, x: number, y: number): string | undefined {
  if (!isBuildingType(type) || type === BuildingType.TAR_PIT) {
    return "Can't place here";
  }
  const footprint = buildingCells(type, x, y);
  if (footprint.some((cell) => !isInsideBuildableMap(cell.x, cell.y))) {
    return "Can't place here";
  }
  const castle = localCastle(room);
  if (type === BuildingType.CASTLE && castle) {
    return "Castle already built";
  }
  if (type !== BuildingType.CASTLE && !castle) {
    return "Need castle";
  }
  if (type !== BuildingType.CASTLE && castle && !isInsideCastleBuildArea(x, y, castle.x, castle.y)) {
    return "Too far from castle";
  }
  if (footprint.some((cell) => insideOtherPartyCastle(room, cell.x, cell.y))) {
    return "Can't place here";
  }
  if (footprint.some((cell) => previewCellOccupied(room, cell.x, cell.y))) {
    return "Can't place here";
  }
  if (countLocalBuildings(room, type) >= buildingLimit(type)) {
    return "Limit reached";
  }
  const stats = buildingLevelAt(type, 1);
  const player = room.state.players.get(room.sessionId) as
    | { wood?: number; stone?: number; gold?: number }
    | undefined;
  if (
    !stats ||
    (player?.wood ?? 0) < stats.wood ||
    (player?.stone ?? 0) < stats.stone ||
    (player?.gold ?? 0) < stats.gold
  ) {
    return "Not enough resources";
  }
  return undefined;
}

function countLocalBuildings(room: Room, type: string): number {
  let count = 0;
  forEachMap(
    room.state.buildings,
    (building: { type?: string; partyId?: string; ownerId?: string }) => {
      if (building.type === type && isLocalPartyBuilding(room, building)) {
        count += 1;
      }
    },
  );
  return count;
}

export function canPreviewPlace(
  room: Room,
  type: string,
  x: number,
  y: number,
  castle: { x: number; y: number } | undefined,
): boolean {
  const footprint = buildingCells(type, x, y);
  if (footprint.some((cell) => !isInsideBuildableMap(cell.x, cell.y))) {
    return false;
  }
  if (type === BuildingType.TAR_PIT) {
    return false;
  }
  if (type === BuildingType.CASTLE && castle) {
    return false;
  }
  if (type !== BuildingType.CASTLE && (!castle || !isInsideCastleBuildArea(x, y, castle.x, castle.y))) {
    return false;
  }
  if (footprint.some((cell) => insideOtherPartyCastle(room, cell.x, cell.y))) {
    return false;
  }
  return footprint.every((cell) => !previewCellOccupied(room, cell.x, cell.y));
}

export function localCastle(room: Room): { x: number; y: number } | undefined {
  let found: { x: number; y: number } | undefined;
  forEachMap(
    room.state.buildings,
    (building: { type?: string; partyId?: string; ownerId?: string; x?: number; y?: number }) => {
      if (building.type === BuildingType.CASTLE && isLocalPartyBuilding(room, building)) {
        found = { x: building.x ?? 0, y: building.y ?? 0 };
      }
    },
  );
  return found;
}

function previewCellOccupied(room: Room, x: number, y: number): boolean {
  let blocked = false;
  forEachMap(room.state.buildings, (building: { type?: string; x?: number; y?: number }) => {
    if (buildingOccupiesCell(x, y, building.x ?? 0, building.y ?? 0, building.type ?? "")) {
      blocked = true;
    }
  });
  if (blocked) {
    return true;
  }
  forEachMap(room.state.resources, (node: { x?: number; y?: number; type?: string }) => {
    if (resourceOccupiesCell(x, y, { x: node.x ?? 0, y: node.y ?? 0, ...(node.type ? { type: node.type } : {}) })) {
      blocked = true;
    }
  });
  if (blocked) {
    return true;
  }
  forEachMap(room.state.players, (player: { x?: number; y?: number; hp?: number }) => {
    if (playerOccupiesCell(x, y, { x: player.x ?? 0, y: player.y ?? 0, ...(player.hp !== undefined ? { hp: player.hp } : {}) })) {
      blocked = true;
    }
  });
  if (blocked) {
    return true;
  }
  forEachMap(room.state.zombies, (zombie: { x?: number; y?: number; type?: number }) => {
    if (zombieOccupiesCell(x, y, { x: zombie.x ?? 0, y: zombie.y ?? 0, ...(zombie.type !== undefined ? { type: zombie.type } : {}) })) {
      blocked = true;
    }
  });
  return blocked;
}

function insideOtherPartyCastle(room: Room, x: number, y: number): boolean {
  let blocked = false;
  forEachMap(
    room.state.buildings,
    (building: { type?: string; partyId?: string; ownerId?: string; x?: number; y?: number }) => {
      if (building.type !== BuildingType.CASTLE || isLocalPartyBuilding(room, building)) {
        return;
      }
      if (isInsideCastleBuildArea(x, y, building.x ?? 0, building.y ?? 0)) {
        blocked = true;
      }
    },
  );
  return blocked;
}
