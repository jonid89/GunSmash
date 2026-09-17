import { BuildingType } from "@zombs/shared";
import { selectBuildingType } from "./hud";

export type SelectedBuilding = (typeof BuildingType)[keyof typeof BuildingType];
export type HotbarMode = "BUILDINGS" | "WEAPONS";
export type ActiveTool = "COLLECT" | "SHOOT";

type SelectionListener = (type: SelectedBuilding) => void;

const listeners = new Set<SelectionListener>();
let selectedType: SelectedBuilding = BuildingType.WALL;
let hotbarMode: HotbarMode = "BUILDINGS";
let activeTool: ActiveTool = "SHOOT";

export function getSelectedBuilding(): SelectedBuilding {
  return selectedType;
}

export function setSelectedBuilding(type: SelectedBuilding): void {
  selectedType = type;
  selectBuildingType(type);
  for (const listener of listeners) {
    listener(type);
  }
}

export function getHotbarMode(): HotbarMode {
  return hotbarMode;
}

export function setHotbarMode(mode: HotbarMode): void {
  hotbarMode = mode;
  syncHotbarChrome();
}

export function toggleHotbarMode(): HotbarMode {
  setHotbarMode(hotbarMode === "BUILDINGS" ? "WEAPONS" : "BUILDINGS");
  return hotbarMode;
}

export function getActiveTool(): ActiveTool {
  return activeTool;
}

export function setActiveTool(tool: ActiveTool): void {
  activeTool = tool;
  syncHotbarChrome();
}

export function onBuildingSelected(listener: SelectionListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function startBuildHotbar(): () => void {
  const hotbar = document.getElementById("hotbar");
  if (!hotbar) {
    return () => {};
  }
  setSelectedBuilding(selectedType);
  syncHotbarChrome();

  const onClick = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof HTMLButtonElement)) {
      return;
    }
    const tool = target.dataset.tool;
    if (tool === "collect") {
      setActiveTool("COLLECT");
      return;
    }
    if (tool === "shoot") {
      setActiveTool("SHOOT");
      return;
    }
    const build = target.dataset.build;
    if (build === BuildingType.STASH) {
      setSelectedBuilding(BuildingType.STASH);
    } else if (build === BuildingType.WALL) {
      setSelectedBuilding(BuildingType.WALL);
    } else if (build === BuildingType.TOWER) {
      setSelectedBuilding(BuildingType.TOWER);
    }
  };

  hotbar.addEventListener("click", onClick);
  return () => {
    hotbar.removeEventListener("click", onClick);
  };
}

function syncHotbarChrome(): void {
  const modeEl = document.getElementById("hotbar-mode");
  if (modeEl) {
    modeEl.textContent = `Active Mode: ${hotbarMode} (Press Q to swap)`;
  }

  const toolRow = document.getElementById("tool-row");
  const buildRow = document.getElementById("build-row");
  toolRow?.classList.toggle("inactive", hotbarMode !== "WEAPONS");
  buildRow?.classList.toggle("inactive", hotbarMode !== "BUILDINGS");

  const toolButtons = document.querySelectorAll<HTMLButtonElement>("#hotbar [data-tool]");
  for (const button of toolButtons) {
    const selected =
      (button.dataset.tool === "collect" && activeTool === "COLLECT") ||
      (button.dataset.tool === "shoot" && activeTool === "SHOOT");
    button.classList.toggle("selected", selected);
  }
}
