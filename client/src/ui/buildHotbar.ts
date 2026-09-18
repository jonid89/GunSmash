import { BuildingType, GAME_CONFIG } from "@zombs/shared";
import { selectBuildingType } from "./hud";

export type SelectedBuilding = (typeof BuildingType)[keyof typeof BuildingType];
export type HotbarMode = "BUILDINGS" | "WEAPONS";
export type ActiveTool = "COLLECT" | "SHOOT" | "SWORD";

type SelectionListener = (type: SelectedBuilding) => void;

const listeners = new Set<SelectionListener>();
let selectedType: SelectedBuilding = BuildingType.WALL;
let hotbarMode: HotbarMode = "BUILDINGS";
let activeTool: ActiveTool = "SHOOT";
let zombieKills = 0;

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

export function swordUnlocked(): boolean {
  return zombieKills >= GAME_CONFIG.WEAPONS.SWORD.UNLOCK_KILLS;
}

export function setActiveTool(tool: ActiveTool): void {
  if (tool === "SWORD" && !swordUnlocked()) {
    return;
  }
  activeTool = tool;
  syncHotbarChrome();
}

export function setHotbarKills(kills: number): void {
  zombieKills = Math.max(0, kills);
  if (activeTool === "SWORD" && !swordUnlocked()) {
    activeTool = "SHOOT";
  }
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
    if (tool === "sword") {
      setActiveTool("SWORD");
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

  const unlocked = swordUnlocked();
  const toolButtons = document.querySelectorAll<HTMLButtonElement>("#hotbar [data-tool]");
  for (const button of toolButtons) {
    const tool = button.dataset.tool;
    if (tool === "sword") {
      button.textContent = unlocked ? "3: Sword" : "3: Locked";
      button.classList.toggle("locked", !unlocked);
      button.disabled = !unlocked;
    }
    const selected =
      (tool === "collect" && activeTool === "COLLECT") ||
      (tool === "shoot" && activeTool === "SHOOT") ||
      (tool === "sword" && activeTool === "SWORD");
    button.classList.toggle("selected", selected);
  }
}
