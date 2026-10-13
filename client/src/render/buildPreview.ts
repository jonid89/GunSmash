import {
  BuildingType,
  buildingLevelStats,
  buildingOccupiesCell,
  buildingVisualId,
  isCombatTower,
  isInsideBuildableMap,
  isInsideStashBuildArea,
  playerOccupiesCell,
  resourceOccupiesCell,
  stashBuildRadius,
  zombieOccupiesCell,
} from "@zombs/shared";
import type { Room } from "@colyseus/sdk";
import { Container, Graphics, Sprite } from "pixi.js";
import { getBuildPreviewCell } from "../input/sample";
import { getHotbarMode, getSelectedBuilding } from "../ui/buildHotbar";
import { isLocalPartyBuilding } from "../net/party";
import { forEachMap } from "../net/schemaMaps";
import { PALETTE } from "./palette";
import { layoutBuildingSprite, lookupBuildingVisual, towerRibbonTexture, towerRibbonTint } from "./visualRegistry";

export function startBuildPreview(world: Container, grid: Graphics, room: Room): () => void {
  const stashRange = new Graphics();
  stashRange.eventMode = "none";
  world.addChild(stashRange);

  const root = new Container();
  root.eventMode = "none";
  const range = new Graphics();
  const ghost = new Sprite();
  ghost.anchor.set(0.5);
  ghost.alpha = 0.5;
  const ribbon = new Sprite();
  ribbon.anchor.set(0.5);
  ribbon.alpha = 0.5;
  root.addChild(range);
  root.addChild(ghost);
  root.addChild(ribbon);
  world.addChild(root);

  return () => {
    const building = getHotbarMode() === "BUILDINGS";
    grid.visible = building;
    if (!building) {
      root.visible = false;
      stashRange.visible = false;
      return;
    }
    const type = getSelectedBuilding();
    const cell = getBuildPreviewCell();
    const stats = buildingLevelStats(type, 1);
    const visual = lookupBuildingVisual(buildingVisualId(type, 1));
    const stash = localStash(room);
    const allowed = canPreviewPlace(room, type, cell.x, cell.y, stash);
    layoutBuildingSprite(ghost, visual);
    ghost.alpha = (allowed ? 0.5 : 0.28) * (visual.alpha ?? 1);
    ghost.tint = allowed ? 0xffffff : PALETTE.status.hpBad;
    if (isCombatTower(type)) {
      ribbon.texture = towerRibbonTexture();
      ribbon.width = ghost.width;
      ribbon.height = ghost.height;
      ribbon.position.copyFrom(ghost.position);
      ribbon.tint = towerRibbonTint(1);
      ribbon.alpha = allowed ? 0.5 : 0.28;
      ribbon.visible = true;
    } else {
      ribbon.visible = false;
    }
    root.position.set(cell.x, cell.y);
    range.clear();
    if (stats.range > 0) {
      range.circle(0, 0, stats.range).stroke({ width: 2, color: PALETTE.accent.gold, alpha: 0.55 });
    }
    stashRange.clear();
    if (stash) {
      stashRange.position.set(stash.x, stash.y);
      stashRange
        .circle(0, 0, stashBuildRadius())
        .stroke({ width: 2, color: PALETTE.accent.gold, alpha: 0.4 });
      stashRange.visible = true;
    } else {
      stashRange.visible = false;
    }
    root.visible = true;
  };
}

function canPreviewPlace(
  room: Room,
  type: string,
  x: number,
  y: number,
  stash: { x: number; y: number } | undefined,
): boolean {
  if (!isInsideBuildableMap(x, y)) {
    return false;
  }
  if (type === BuildingType.STASH && stash) {
    return false;
  }
  if (type !== BuildingType.STASH && (!stash || !isInsideStashBuildArea(x, y, stash.x, stash.y))) {
    return false;
  }
  if (insideOtherPartyStash(room, x, y)) {
    return false;
  }
  return !previewCellOccupied(room, x, y);
}

function previewCellOccupied(room: Room, x: number, y: number): boolean {
  let blocked = false;
  forEachMap(room.state.buildings, (building: { x?: number; y?: number }) => {
    if (buildingOccupiesCell(x, y, building.x ?? 0, building.y ?? 0)) {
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

function insideOtherPartyStash(room: Room, x: number, y: number): boolean {
  let blocked = false;
  forEachMap(
    room.state.buildings,
    (building: { type?: string; partyId?: string; ownerId?: string; x?: number; y?: number }) => {
      if (building.type !== BuildingType.STASH || isLocalPartyBuilding(room, building)) {
        return;
      }
      if (isInsideStashBuildArea(x, y, building.x ?? 0, building.y ?? 0)) {
        blocked = true;
      }
    },
  );
  return blocked;
}

function localStash(room: Room): { x: number; y: number } | undefined {
  let found: { x: number; y: number } | undefined;
  forEachMap(
    room.state.buildings,
    (building: { type?: string; partyId?: string; ownerId?: string; x?: number; y?: number }) => {
      if (building.type === BuildingType.STASH && isLocalPartyBuilding(room, building)) {
        found = { x: building.x ?? 0, y: building.y ?? 0 };
      }
    },
  );
  return found;
}
