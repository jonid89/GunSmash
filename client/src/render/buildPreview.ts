import {
  BuildingType,
  buildingCellsWide,
  buildingFootprintCenter,
  buildingLevelStats,
  buildingVisualId,
  isCombatTower,
  castleBuildRadius,
} from "@zombs/shared";
import type { Room } from "@colyseus/sdk";
import { Container, Graphics, Sprite } from "pixi.js";
import { getBuildPreviewCell } from "../input/sample";
import { getHotbarMode, getSelectedBuilding } from "../ui/buildHotbar";
import { canPreviewPlace, localCastle } from "./buildRules";
import { PALETTE } from "./palette";
import { layoutBuildingSprite, layoutTowerOverlay, layoutTowerRibbon, lookupBuildingVisual, towerOverlayKit } from "./visualRegistry";

export function startBuildPreview(world: Container, grid: Graphics, room: Room): () => void {
  const castleRange = new Graphics();
  castleRange.eventMode = "none";
  world.addChild(castleRange);

  const root = new Container();
  root.eventMode = "none";
  const range = new Graphics();
  const ghost = new Sprite();
  ghost.anchor.set(0.5);
  ghost.alpha = 0.5;
  const weaponBase = new Sprite();
  weaponBase.alpha = 0.5;
  const shooter = new Sprite();
  shooter.alpha = 0.5;
  const ribbon = new Sprite();
  ribbon.anchor.set(0.5);
  ribbon.alpha = 0.5;
  root.addChild(range);
  root.addChild(ghost);
  root.addChild(shooter);
  root.addChild(weaponBase);
  root.addChild(ribbon);
  world.addChild(root);

  return () => {
    const building = getHotbarMode() === "BUILDINGS";
    grid.visible = building;
    if (!building) {
      root.visible = false;
      castleRange.visible = false;
      return;
    }
    const type = getSelectedBuilding();
    const cell = getBuildPreviewCell();
    const stats = buildingLevelStats(type, 1);
    const visual = lookupBuildingVisual(buildingVisualId(type, 1));
    const castle = localCastle(room);
    const allowed = canPreviewPlace(room, type, cell.x, cell.y, castle);
    layoutBuildingSprite(ghost, visual, buildingCellsWide(type));
    ghost.alpha = (allowed ? 0.5 : 0.28) * (visual.alpha ?? 1);
    ghost.tint = allowed ? (visual.tint ?? 0xffffff) : PALETTE.status.hpBad;
    const kit = towerOverlayKit(type);
    const overlayAlpha = allowed ? 0.5 : 0.28;
    if (kit?.base) {
      layoutTowerOverlay(weaponBase, kit.base, ghost);
      weaponBase.alpha = overlayAlpha;
      weaponBase.visible = true;
    } else {
      weaponBase.visible = false;
    }
    if (kit?.shooter) {
      layoutTowerOverlay(shooter, kit.shooter, ghost);
      shooter.alpha = overlayAlpha;
      shooter.visible = true;
    } else {
      shooter.visible = false;
    }
    if (isCombatTower(type) || type === BuildingType.CASTLE) {
      layoutTowerRibbon(ribbon, ghost, 1, type === BuildingType.CASTLE);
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
    castleRange.clear();
    if (castle) {
      const origin = buildingFootprintCenter(BuildingType.CASTLE, castle.x, castle.y);
      castleRange.position.set(origin.x, origin.y);
      castleRange
        .circle(0, 0, castleBuildRadius())
        .stroke({ width: 2, color: PALETTE.accent.gold, alpha: 0.4 });
      castleRange.visible = true;
    } else {
      castleRange.visible = false;
    }
    root.visible = true;
  };
}
