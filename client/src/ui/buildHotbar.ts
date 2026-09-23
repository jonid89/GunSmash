import { BuildingType } from "@zombs/shared";
import { selectBuildingType } from "./hud";

export type SelectedBuilding = (typeof BuildingType)[keyof typeof BuildingType];
export type HotbarMode = "BUILDINGS" | "WEAPONS";
export type ActiveTool = "AXE" | "BOW" | "SWORD" | "MACE" | "BOMB";

type SelectionListener = (type: SelectedBuilding) => void;

const listeners = new Set<SelectionListener>();
let selectedType: SelectedBuilding = BuildingType.STASH;
let hotbarMode: HotbarMode = "BUILDINGS";
let activeTool: ActiveTool = "AXE";
let swordOwned = false;
let bowOwned = false;
let maceOwned = false;
let bombOwned = false;
let stashOwned = false;

export function getSelectedBuilding(): SelectedBuilding {
  return selectedType;
}

export function setSelectedBuilding(type: SelectedBuilding): void {
  if (type !== BuildingType.STASH && !stashOwned) {
    return;
  }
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
  return swordOwned;
}

export function bowUnlocked(): boolean {
  return bowOwned;
}

export function maceUnlocked(): boolean {
  return maceOwned;
}

export function bombUnlocked(): boolean {
  return bombOwned;
}

export function setActiveTool(tool: ActiveTool): void {
  if (tool === "SWORD" && !swordUnlocked()) {
    return;
  }
  if (tool === "BOW" && !bowUnlocked()) {
    return;
  }
  if (tool === "MACE" && !maceUnlocked()) {
    return;
  }
  if (tool === "BOMB" && !bombUnlocked()) {
    return;
  }
  activeTool = tool;
  syncHotbarChrome();
}

export function setSwordUnlocked(unlocked: boolean): void {
  swordOwned = unlocked;
  if (activeTool === "SWORD" && !swordOwned) {
    activeTool = "AXE";
  }
  syncHotbarChrome();
}

export function setStashOwned(owned: boolean): void {
  stashOwned = owned;
  if (!owned && selectedType !== BuildingType.STASH) {
    selectedType = BuildingType.STASH;
    selectBuildingType(selectedType);
  }
  syncHotbarChrome();
}

export function setBowUnlocked(unlocked: boolean): void {
  bowOwned = unlocked;
  if (activeTool === "BOW" && !bowOwned) {
    activeTool = "AXE";
  }
  syncHotbarChrome();
}

export function setMaceUnlocked(unlocked: boolean): void {
  maceOwned = unlocked;
  if (activeTool === "MACE" && !maceOwned) {
    activeTool = "AXE";
  }
  syncHotbarChrome();
}

export function setBombUnlocked(unlocked: boolean): void {
  bombOwned = unlocked;
  if (activeTool === "BOMB" && !bombOwned) {
    activeTool = "AXE";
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
    if (tool === "axe") {
      setActiveTool("AXE");
      return;
    }
    if (tool === "bow") {
      setActiveTool("BOW");
      return;
    }
    if (tool === "sword") {
      setActiveTool("SWORD");
      return;
    }
    if (tool === "mace") {
      setActiveTool("MACE");
      return;
    }
    if (tool === "bomb") {
      setActiveTool("BOMB");
      return;
    }
    const build = target.dataset.build;
    if (build === BuildingType.STASH) {
      setSelectedBuilding(BuildingType.STASH);
    } else if (build === BuildingType.WALL) {
      setSelectedBuilding(BuildingType.WALL);
    } else if (build === BuildingType.ARROW_TOWER) {
      setSelectedBuilding(BuildingType.ARROW_TOWER);
    } else if (build === BuildingType.MAGE_TOWER) {
      setSelectedBuilding(BuildingType.MAGE_TOWER);
    } else if (build === BuildingType.CANNON_TOWER) {
      setSelectedBuilding(BuildingType.CANNON_TOWER);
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

  const sword = swordUnlocked();
  const bow = bowUnlocked();
  const mace = maceUnlocked();
  const bomb = bombUnlocked();
  const toolButtons = document.querySelectorAll<HTMLButtonElement>("#hotbar [data-tool]");
  for (const button of toolButtons) {
    const tool = button.dataset.tool;
    if (tool === "bow") {
      button.textContent = bow ? "2: Bow" : "2: Locked";
      button.classList.toggle("locked", !bow);
      button.disabled = !bow;
    }
    if (tool === "sword") {
      button.textContent = sword ? "3: Sword" : "3: Locked";
      button.classList.toggle("locked", !sword);
      button.disabled = !sword;
    }
    if (tool === "mace") {
      button.textContent = mace ? "4: Mace" : "4: Locked";
      button.classList.toggle("locked", !mace);
      button.disabled = !mace;
    }
    if (tool === "bomb") {
      button.textContent = bomb ? "5: Bomb" : "5: Locked";
      button.classList.toggle("locked", !bomb);
      button.disabled = !bomb;
    }
    const selected =
      (tool === "axe" && activeTool === "AXE") ||
      (tool === "bow" && activeTool === "BOW") ||
      (tool === "sword" && activeTool === "SWORD") ||
      (tool === "mace" && activeTool === "MACE") ||
      (tool === "bomb" && activeTool === "BOMB");
    button.classList.toggle("selected", selected);
  }

  const buildButtons = document.querySelectorAll<HTMLButtonElement>("#hotbar [data-build]");
  for (const button of buildButtons) {
    const type = button.dataset.build;
    const locked = type !== BuildingType.STASH && !stashOwned;
    button.classList.toggle("locked", locked);
    button.disabled = locked;
  }
}
