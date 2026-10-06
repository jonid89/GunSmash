import { GAME_CONFIG, buildingLevelStats, buildingVisualId, isCombatTower } from "@zombs/shared";
import { Container, Graphics, Sprite } from "pixi.js";
import { getBuildPreviewCell } from "../input/sample";
import { getHotbarMode, getSelectedBuilding } from "../ui/buildHotbar";
import { PALETTE } from "./palette";
import { layoutBuildingSprite, lookupBuildingVisual, towerRibbonTexture, towerRibbonTint } from "./visualRegistry";

export function startBuildPreview(world: Container, grid: Graphics): () => void {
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
      return;
    }
    const type = getSelectedBuilding();
    const cell = getBuildPreviewCell();
    const stats = buildingLevelStats(type, 1);
    const visual = lookupBuildingVisual(buildingVisualId(type, 1));
    layoutBuildingSprite(ghost, visual);
    ghost.alpha = 0.5 * (visual.alpha ?? 1);
    if (isCombatTower(type)) {
      ribbon.texture = towerRibbonTexture();
      ribbon.width = ghost.width;
      ribbon.height = ghost.height;
      ribbon.position.copyFrom(ghost.position);
      ribbon.tint = towerRibbonTint(1);
      ribbon.alpha = 0.5;
      ribbon.visible = true;
    } else {
      ribbon.visible = false;
    }
    root.position.set(cell.x, cell.y);
    range.clear();
    if (stats.range > 0) {
      range.circle(0, 0, stats.range).stroke({ width: 2, color: PALETTE.accent.gold, alpha: 0.55 });
    }
    root.visible = true;
  };
}
