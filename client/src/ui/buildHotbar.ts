import type { Room } from "@colyseus/sdk";
import { BuildingType, GAME_CONFIG, buildingLimit, isBuildingType } from "@zombs/shared";
import { getStateCallbacks } from "../net/colyseus";
import { selectBuildingType } from "./hud";

export type SelectedBuilding = (typeof BuildingType)[keyof typeof BuildingType];
export type HotbarMode = "BUILDINGS" | "WEAPONS";
export type ActiveTool = "PICKAXE" | "BOW" | "SWORD" | "MACE" | "FIREBALL" | "SPEAR" | "STAFF" | "POTION";

type SelectionListener = (type: SelectedBuilding) => void;

const listeners = new Set<SelectionListener>();
let selectedType: SelectedBuilding = BuildingType.STASH;
let hotbarMode: HotbarMode = "WEAPONS";
let activeTool: ActiveTool = "PICKAXE";
let swordOwned = false;
let bowOwned = false;
let maceOwned = false;
let fireballOwned = false;
let spearOwned = false;
let staffOwned = false;
let potionCount = 0;
let stashOwned = false;
let hotbarRoom: Room | undefined;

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

export function fireballUnlocked(): boolean {
  return fireballOwned;
}

export function spearUnlocked(): boolean {
  return spearOwned;
}

export function staffUnlocked(): boolean {
  return staffOwned;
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
  if (tool === "FIREBALL" && !fireballUnlocked()) {
    return;
  }
  if (tool === "SPEAR" && !spearUnlocked()) {
    return;
  }
  if (tool === "STAFF" && !staffUnlocked()) {
    return;
  }
  activeTool = tool;
  syncHotbarChrome();
}

export function setSwordUnlocked(unlocked: boolean): void {
  swordOwned = unlocked;
  if (activeTool === "SWORD" && !swordOwned) {
    activeTool = "PICKAXE";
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
    activeTool = "PICKAXE";
  }
  syncHotbarChrome();
}

export function setMaceUnlocked(unlocked: boolean): void {
  maceOwned = unlocked;
  if (activeTool === "MACE" && !maceOwned) {
    activeTool = "PICKAXE";
  }
  syncHotbarChrome();
}

export function setFireballUnlocked(unlocked: boolean): void {
  fireballOwned = unlocked;
  if (activeTool === "FIREBALL" && !fireballOwned) {
    activeTool = "PICKAXE";
  }
  syncHotbarChrome();
}

export function setSpearUnlocked(unlocked: boolean): void {
  spearOwned = unlocked;
  if (activeTool === "SPEAR" && !spearOwned) {
    activeTool = "PICKAXE";
  }
  syncHotbarChrome();
}

export function setPotionCount(count: number): void {
  potionCount = Math.max(0, Math.round(count));
  syncHotbarChrome();
}

export function setStaffUnlocked(unlocked: boolean): void {
  staffOwned = unlocked;
  if (activeTool === "STAFF" && !staffOwned) {
    activeTool = "PICKAXE";
  }
  syncHotbarChrome();
}

export function onBuildingSelected(listener: SelectionListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function startBuildHotbar(room: Room): () => void {
  const hotbar = document.getElementById("hotbar");
  if (!hotbar) {
    return () => {};
  }
  hotbarRoom = room;
  setSelectedBuilding(selectedType);
  syncHotbarChrome();

  const callbacks = getStateCallbacks(room);
  const buildings = callbacks(room.state).buildings;
  buildings?.onAdd(() => {
    syncHotbarChrome();
  });
  buildings?.onRemove(() => {
    syncHotbarChrome();
  });

  const onClick = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof HTMLButtonElement)) {
      return;
    }
    const tool = target.dataset.tool;
    if (tool === "pickaxe") {
      setActiveTool("PICKAXE");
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
    if (tool === "fireball") {
      setActiveTool("FIREBALL");
      return;
    }
    if (tool === "spear") {
      setActiveTool("SPEAR");
      return;
    }
    if (tool === "staff") {
      setActiveTool("STAFF");
      return;
    }
    if (tool === "potion") {
      setActiveTool("POTION");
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
    hotbarRoom = undefined;
  };
}

function ownedBuildingCount(type: string): number {
  const room = hotbarRoom;
  if (!room) {
    return 0;
  }
  let count = 0;
  room.state.buildings?.forEach((building: { type?: string; ownerId?: string }) => {
    if (building.ownerId === room.sessionId && building.type === type) {
      count += 1;
    }
  });
  return count;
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
  const fireball = fireballUnlocked();
  const spear = spearUnlocked();
  const staff = staffUnlocked();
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
    if (tool === "fireball") {
      button.textContent = fireball ? "5: Fireball" : "5: Locked";
      button.classList.toggle("locked", !fireball);
      button.disabled = !fireball;
    }
    if (tool === "spear") {
      button.textContent = spear ? "6: Spear" : "6: Locked";
      button.classList.toggle("locked", !spear);
      button.disabled = !spear;
    }
    if (tool === "staff") {
      button.textContent = staff ? "7: Staff" : "7: Locked";
      button.classList.toggle("locked", !staff);
      button.disabled = !staff;
    }
    if (tool === "potion") {
      const maxStack = GAME_CONFIG.ITEMS.potion.maxStack;
      button.textContent = `8: Potion ${potionCount}/${maxStack}`;
      button.classList.toggle("locked", potionCount <= 0);
      button.disabled = false;
    }
    const selected =
      (tool === "pickaxe" && activeTool === "PICKAXE") ||
      (tool === "bow" && activeTool === "BOW") ||
      (tool === "sword" && activeTool === "SWORD") ||
      (tool === "mace" && activeTool === "MACE") ||
      (tool === "fireball" && activeTool === "FIREBALL") ||
      (tool === "spear" && activeTool === "SPEAR") ||
      (tool === "staff" && activeTool === "STAFF") ||
      (tool === "potion" && activeTool === "POTION");
    button.classList.toggle("selected", selected);
  }

  const buildButtons = document.querySelectorAll<HTMLButtonElement>("#hotbar [data-build]");
  for (const button of buildButtons) {
    const type = button.dataset.build;
    const locked = type !== BuildingType.STASH && !stashOwned;
    button.classList.toggle("locked", locked);
    button.disabled = locked;
    if (type && isBuildingType(type)) {
      const label = BUILD_LABELS[type] ?? type;
      const slot = BUILD_SLOTS[type] ?? "";
      button.textContent = `${slot} ${label} ${ownedBuildingCount(type)}/${buildingLimit(type)}`;
    }
    button.classList.toggle("selected", type === selectedType);
  }
}

const BUILD_LABELS: Record<string, string> = {
  stash: "Stash",
  wall: "Wall",
  arrowTower: "Arrow Tower",
  mageTower: "Mage Tower",
  cannonTower: "Cannon Tower",
};

const BUILD_SLOTS: Record<string, string> = {
  stash: "1",
  wall: "2",
  arrowTower: "3",
  mageTower: "4",
  cannonTower: "5",
};
