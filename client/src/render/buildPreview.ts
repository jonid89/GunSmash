import { GAME_CONFIG, buildingLevelStats, buildingVisualId } from "@zombs/shared";
import { Container, Graphics, Sprite } from "pixi.js";
import { getBuildPreviewCell } from "../input/sample";
import { getHotbarMode, getSelectedBuilding } from "../ui/buildHotbar";
import { PALETTE } from "./palette";
import { atlasTexture, lookupBuildingVisual } from "./visualRegistry";

export function startBuildPreview(world: Container): () => void {
  const root = new Container();
  root.eventMode = "none";
  const range = new Graphics();
  const ghost = new Sprite();
  ghost.anchor.set(0.5);
  ghost.alpha = 0.5;
  root.addChild(range);
  root.addChild(ghost);
  world.addChild(root);

  return () => {
    if (getHotbarMode() !== "BUILDINGS") {
      root.visible = false;
      return;
    }
    const type = getSelectedBuilding();
    const cell = getBuildPreviewCell();
    const stats = buildingLevelStats(type, 1);
    const visual = lookupBuildingVisual(buildingVisualId(type, 1));
    const size = GAME_CONFIG.WORLD.GRID_SIZE * visual.sizeScale;
    ghost.texture = atlasTexture(visual.frame);
    ghost.width = size;
    ghost.height = size;
    ghost.alpha = 0.5 * (visual.alpha ?? 1);
    root.position.set(cell.x, cell.y);
    range.clear();
    if (stats.range > 0) {
      range.circle(0, 0, stats.range).stroke({ width: 2, color: PALETTE.accent.gold, alpha: 0.55 });
    }
    root.visible = true;
  };
}
