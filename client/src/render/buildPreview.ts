import {
  BuildingType,
  buildingCellsWide,
  buildingFootprintCenter,
  buildingLevelStats,
  buildingVisualId,
  isCombatTower,
  castleBuildRadius,
} from "@nomadfort/shared";
import type { Room } from "@colyseus/sdk";
import { Container, Graphics, Sprite } from "pixi.js";
import { getBuildPreviewCell } from "../input/sample";
import { getHotbarMode, getSelectedBuilding } from "../ui/buildHotbar";
import { canPreviewPlace, localCastle } from "./buildRules";
import { PALETTE } from "./palette";
import {
  CASTLE_RIBBON_MAX,
  layoutBuildingSprite,
  layoutCastleStack,
  layoutTowerOverlay,
  layoutTowerRibbon,
  layoutTowerStack,
  layoutWallStack,
  lookupBuildingVisual,
  towerOverlayKit,
  WALL_ARMOR_SLOTS,
  WALL_MID_MAX,
} from "./visualRegistry";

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
  const wallMids = Array.from({ length: WALL_MID_MAX }, () => new Sprite());
  const wallTop = new Sprite();
  const wallArmors = Array.from({ length: WALL_ARMOR_SLOTS }, () => new Sprite());
  const castleTowers = new Sprite();
  const castleTowersTops = new Sprite();
  const castleRibbons = Array.from({ length: CASTLE_RIBBON_MAX }, () => new Sprite());
  const towerPedestal = new Sprite();
  const towerArmor = new Sprite();
  root.addChild(range);
  root.addChild(towerPedestal);
  root.addChild(ghost);
  const armor0 = wallArmors[0];
  if (armor0) {
    root.addChild(armor0);
  }
  for (let i = 0; i < wallMids.length; i++) {
    const mid = wallMids[i];
    const armor = wallArmors[i + 1];
    if (mid) {
      root.addChild(mid);
    }
    if (armor) {
      root.addChild(armor);
    }
  }
  root.addChild(wallTop);
  root.addChild(castleTowers);
  root.addChild(castleTowersTops);
  for (const flag of castleRibbons) {
    root.addChild(flag);
  }
  root.addChild(towerArmor);
  root.addChild(ribbon);
  root.addChild(shooter);
  root.addChild(weaponBase);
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
    const overlayAlpha = allowed ? 0.5 : 0.28;
    const tint = allowed ? (visual.tint ?? 0xffffff) : PALETTE.status.hpBad;
    if (type === BuildingType.WALL) {
      castleTowers.visible = false;
      castleTowersTops.visible = false;
      for (const flag of castleRibbons) {
        flag.visible = false;
      }
      towerPedestal.visible = false;
      towerArmor.visible = false;
      layoutWallStack(
        { base: ghost, mids: wallMids, top: wallTop, armors: wallArmors },
        1,
        { alpha: overlayAlpha * (visual.alpha ?? 1), tint },
      );
    } else if (type === BuildingType.CASTLE) {
      for (const mid of wallMids) {
        mid.visible = false;
      }
      for (const armor of wallArmors) {
        armor.visible = false;
      }
      wallTop.visible = false;
      towerPedestal.visible = false;
      towerArmor.visible = false;
      layoutCastleStack(
        { body: ghost, towers: castleTowers, towersTops: castleTowersTops, ribbons: castleRibbons },
        1,
        { alpha: overlayAlpha * (visual.alpha ?? 1), tint },
      );
    } else {
      for (const mid of wallMids) {
        mid.visible = false;
      }
      for (const armor of wallArmors) {
        armor.visible = false;
      }
      wallTop.visible = false;
      castleTowers.visible = false;
      castleTowersTops.visible = false;
      for (const flag of castleRibbons) {
        flag.visible = false;
      }
      if (isCombatTower(type)) {
        layoutTowerStack(
          { body: ghost, pedestal: towerPedestal, armor: towerArmor },
          type,
          1,
          { alpha: overlayAlpha * (visual.alpha ?? 1), tint },
        );
      } else {
        towerPedestal.visible = false;
        towerArmor.visible = false;
        layoutBuildingSprite(ghost, visual, buildingCellsWide(type));
        ghost.alpha = overlayAlpha * (visual.alpha ?? 1);
        ghost.tint = tint;
      }
    }
    const kit = towerOverlayKit(type);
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
    if (isCombatTower(type)) {
      layoutTowerRibbon(ribbon, ghost, 1);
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
