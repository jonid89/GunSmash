import type { Room } from "@colyseus/sdk";
import { BuildingType, GAME_CONFIG, buildingDisplayName, buildingLevelStats, buildingLimit, buildingVisualId, isBuildingType, isWeaponType, shopItemComingSoon, weaponVisualId } from "@gunsmash/shared";
import { fieldBind, getStateCallbacks } from "../net/colyseus";
import { listenFields } from "../net/schemaMaps";
import { isLocalPartyBuilding } from "../net/party";
import { playLocal, SFX } from "../audio";
import { drawAtlasFrame, drawBuildingIcon, drawFireballIcon, drawMechWeaponIcon, lookupWeaponVisual } from "../render/visualRegistry";
import { paintCostRow } from "./costIcons";
import { selectBuildingType } from "./hud";
import { flashShopWeapon } from "./shop";

export type SelectedBuilding = (typeof BuildingType)[keyof typeof BuildingType];
export type HotbarMode = "BUILDINGS" | "WEAPONS";
export type ActiveTool = "PICKAXE" | "AUTOMATIC_RIFLE" | "BEAM_SABER" | "HAMMER" | "BAZOOKA" | "SPEAR" | "SNIPER" | "POTION";

type SelectionListener = (type: SelectedBuilding) => void;

const listeners = new Set<SelectionListener>();
let selectedType: SelectedBuilding = BuildingType.CASTLE;
let hotbarMode: HotbarMode = "WEAPONS";
let activeTool: ActiveTool = "AUTOMATIC_RIFLE";
let swordOwned = true;
let bowOwned = true;
let hammerOwned = false;
let fireballOwned = false;
let spearOwned = false;
let staffOwned = false;
let fireballShots = 0;
let staffShots = 0;
let potionCount = 0;
let castleOwned = false;
let hotbarRoom: Room | undefined;
let costTip: HTMLElement | undefined;
const queuedWeaponFlash = new Set<string>();
let weaponLevelsReady = false;

const weaponLevels: Record<string, number> = {
  pickaxe: 1,
  automaticRifle: 1,
  beamSaber: 1,
  hammer: 1,
  bazooka: 1,
  spear: 1,
  sniper: 1,
};

export function getSelectedBuilding(): SelectedBuilding {
  return selectedType;
}

export function setSelectedBuilding(type: SelectedBuilding): void {
  if (type === BuildingType.TAR_PIT) {
    return;
  }
  if (type !== BuildingType.CASTLE && !castleOwned) {
    return;
  }
  const already = type === selectedType && hotbarMode === "BUILDINGS";
  selectedType = type;
  setHotbarMode("BUILDINGS");
  selectBuildingType(type);
  if (!already) {
    playLocal(SFX.equip);
  }
  for (const listener of listeners) {
    listener(type);
  }
}

export function getHotbarMode(): HotbarMode {
  return hotbarMode;
}

export function setHotbarMode(mode: HotbarMode): void {
  hotbarMode = mode;
  if (mode !== "BUILDINGS") {
    hideBuildCostTip();
  }
  syncHotbarChrome();
}

export function toggleHotbarMode(): HotbarMode {
  setHotbarMode(hotbarMode === "BUILDINGS" ? "WEAPONS" : "BUILDINGS");
  return hotbarMode;
}

export function getActiveTool(): ActiveTool {
  return activeTool;
}

export function activeToolWeaponId(tool: ActiveTool = activeTool): string {
  if (tool === "POTION") {
    return "potion";
  }
  if (tool === "AUTOMATIC_RIFLE") {
    return "automaticRifle";
  }
  if (tool === "BEAM_SABER") {
    return "beamSaber";
  }
  return tool.toLowerCase();
}

export function swordUnlocked(): boolean {
  return swordOwned;
}

export function bowUnlocked(): boolean {
  return bowOwned;
}

export function hammerUnlocked(): boolean {
  return hammerOwned;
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
  if (tool === "BEAM_SABER" && !swordUnlocked()) {
    return;
  }
  if (tool === "AUTOMATIC_RIFLE" && !bowUnlocked()) {
    return;
  }
  if (tool === "HAMMER" && !hammerUnlocked()) {
    return;
  }
  if (tool === "BAZOOKA" && !fireballUnlocked()) {
    return;
  }
  if (tool === "SPEAR" && !spearUnlocked()) {
    return;
  }
  if (tool === "SNIPER" && !staffUnlocked()) {
    return;
  }
  if (toolComingSoon(activeToolWeaponId(tool))) {
    return;
  }
  if (tool === "POTION" && potionCount <= 0) {
    return;
  }
  const already = tool === activeTool && hotbarMode === "WEAPONS";
  if (already) {
    return;
  }
  activeTool = tool;
  setHotbarMode("WEAPONS");
  playLocal(SFX.equip);
}

export function setSwordUnlocked(unlocked: boolean): void {
  const gained = unlocked && !swordOwned;
  swordOwned = unlocked;
  if (activeTool === "BEAM_SABER" && !swordOwned) {
    activeTool = "AUTOMATIC_RIFLE";
  }
  syncHotbarChrome();
  if (gained) {
    flashWeaponGain("beamSaber");
  }
}

export function setCastleOwned(owned: boolean): void {
  castleOwned = owned;
  if (!owned && selectedType !== BuildingType.CASTLE) {
    selectedType = BuildingType.CASTLE;
    selectBuildingType(selectedType);
  }
  if (owned && selectedType === BuildingType.CASTLE) {
    selectedType = BuildingType.ARROW_TOWER;
    selectBuildingType(selectedType);
  }
  syncHotbarChrome();
}

export function setBowUnlocked(unlocked: boolean): void {
  const gained = unlocked && !bowOwned;
  bowOwned = unlocked;
  if (activeTool === "AUTOMATIC_RIFLE" && !bowOwned) {
    activeTool = "AUTOMATIC_RIFLE";
  }
  syncHotbarChrome();
  if (gained) {
    flashWeaponGain("automaticRifle");
  }
}

export function setHammerUnlocked(unlocked: boolean): void {
  const gained = unlocked && !hammerOwned;
  hammerOwned = unlocked;
  if (activeTool === "HAMMER" && !hammerOwned) {
    activeTool = "AUTOMATIC_RIFLE";
  }
  syncHotbarChrome();
  if (gained) {
    flashWeaponGain("hammer");
  }
}

export function setFireballUnlocked(unlocked: boolean): void {
  const gained = unlocked && !fireballOwned;
  fireballOwned = unlocked;
  if (activeTool === "BAZOOKA" && !fireballOwned) {
    activeTool = "AUTOMATIC_RIFLE";
  }
  syncHotbarChrome();
  if (gained) {
    flashWeaponGain("bazooka");
    setActiveTool("BAZOOKA");
  }
}

export function setSpearUnlocked(unlocked: boolean): void {
  const gained = unlocked && !spearOwned;
  spearOwned = unlocked;
  if (activeTool === "SPEAR" && !spearOwned) {
    activeTool = "AUTOMATIC_RIFLE";
  }
  syncHotbarChrome();
  if (gained) {
    flashWeaponGain("spear");
  }
}

export function setStaffUnlocked(unlocked: boolean): void {
  const gained = unlocked && !staffOwned;
  staffOwned = unlocked;
  if (activeTool === "SNIPER" && !staffOwned) {
    activeTool = "AUTOMATIC_RIFLE";
  }
  syncHotbarChrome();
  if (gained) {
    flashWeaponGain("sniper");
    setActiveTool("SNIPER");
  }
}

export function setSpecialWeaponShots(nextFireball: number, nextStaff: number): void {
  fireballShots = Math.max(0, Math.round(nextFireball));
  staffShots = Math.max(0, Math.round(nextStaff));
  syncHotbarChrome();
}

export function setPotionCount(count: number): void {
  potionCount = Math.max(0, Math.round(count));
  if (potionCount <= 0 && activeTool === "POTION") {
    setActiveTool("AUTOMATIC_RIFLE");
    return;
  }
  syncHotbarChrome();
}

export function setWeaponLevels(next: Partial<typeof weaponLevels>): void {
  for (const [id, level] of Object.entries(next)) {
    if (typeof level !== "number") {
      continue;
    }
    const prev = weaponLevels[id] ?? 1;
    if (level > prev) {
      flashWeaponGain(id);
      if (weaponLevelsReady) {
        playLocal(SFX.weaponUpgrade);
      }
    }
  }
  Object.assign(weaponLevels, next);
  weaponLevelsReady = true;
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
  selectBuildingType(selectedType);
  paintHotbarIcons();
  setHotbarMode("WEAPONS");

  const callbacks = getStateCallbacks(room);
  const buildings = callbacks(room.state).buildings;
  buildings?.onAdd(() => {
    syncHotbarChrome();
  });
  buildings?.onRemove(() => {
    syncHotbarChrome();
  });
  const buffs = callbacks(room.state).buffs;
  const bind = fieldBind(callbacks);
  const syncShots = (): void => {
    const buff = room.state.buffs?.get(room.sessionId) as
      | { fireballShots?: number; staffShots?: number }
      | undefined;
    setSpecialWeaponShots(buff?.fireballShots ?? 0, buff?.staffShots ?? 0);
  };
  const watchBuff = (
    buff: { fireballShots?: number; staffShots?: number; speedUntil?: number; radarUntil?: number },
    sessionId: string,
  ): void => {
    if (sessionId !== room.sessionId) {
      return;
    }
    let lastSpeedUntil = buff.speedUntil ?? 0;
    let lastRadarUntil = buff.radarUntil ?? 0;
    let lastFireballShots = buff.fireballShots ?? 0;
    let lastStaffShots = buff.staffShots ?? 0;
    listenFields(bind, buff, ["fireballShots", "staffShots"], () => {
      const nextFireball = buff.fireballShots ?? 0;
      const nextStaff = buff.staffShots ?? 0;
      if (nextFireball > lastFireballShots && lastFireballShots > 0) {
        playLocal(SFX.equip);
      }
      if (nextStaff > lastStaffShots && lastStaffShots > 0) {
        playLocal(SFX.equip);
      }
      lastFireballShots = nextFireball;
      lastStaffShots = nextStaff;
      syncShots();
    });
    listenFields(bind, buff, ["speedUntil", "radarUntil"], () => {
      const speedUntil = buff.speedUntil ?? 0;
      const radarUntil = buff.radarUntil ?? 0;
      if (speedUntil > lastSpeedUntil) {
        playLocal(SFX.drink);
      }
      if (radarUntil > lastRadarUntil) {
        playLocal(SFX.gemsClaimed);
      }
      lastSpeedUntil = speedUntil;
      lastRadarUntil = radarUntil;
    });
    syncShots();
  };
  buffs?.onAdd(watchBuff);
  const existingBuff = room.state.buffs?.get(room.sessionId) as
    | { fireballShots?: number; staffShots?: number; speedUntil?: number; radarUntil?: number }
    | undefined;
  if (existingBuff) {
    watchBuff(existingBuff, room.sessionId);
  } else {
    syncShots();
  }

  const onClick = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }
    const button = target.closest("button");
    if (!(button instanceof HTMLButtonElement) || button.disabled) {
      return;
    }
    const tool = button.dataset.tool;
    if (tool === "pickaxe") {
      setActiveTool("AUTOMATIC_RIFLE");
      return;
    }
    if (tool === "automaticRifle") {
      setActiveTool("AUTOMATIC_RIFLE");
      return;
    }
    if (tool === "beamSaber") {
      setActiveTool("BEAM_SABER");
      return;
    }
    if (tool === "hammer") {
      setActiveTool("HAMMER");
      return;
    }
    if (tool === "bazooka") {
      setActiveTool("BAZOOKA");
      return;
    }
    if (tool === "spear") {
      setActiveTool("SPEAR");
      return;
    }
    if (tool === "sniper") {
      setActiveTool("SNIPER");
      return;
    }
    if (tool === "potion") {
      setActiveTool("POTION");
      return;
    }
    const build = button.dataset.build;
    if (build && isBuildingType(build)) {
      setSelectedBuilding(build);
    }
  };

  const onBuildHover = (event: Event): void => {
    if (event.type === "pointerleave" || event.type === "focusout") {
      const next =
        "relatedTarget" in event && event.relatedTarget instanceof Element ? event.relatedTarget : undefined;
      if (next?.closest("#build-row [data-build]")) {
        return;
      }
      hideBuildCostTip();
      return;
    }
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }
    const button = target.closest<HTMLButtonElement>("#build-row [data-build]");
    if (button) {
      showBuildCostTip(button);
      return;
    }
    hideBuildCostTip();
  };

  hotbar.addEventListener("click", onClick);
  hotbar.addEventListener("pointerover", onBuildHover);
  hotbar.addEventListener("pointerleave", onBuildHover);
  hotbar.addEventListener("focusin", onBuildHover);
  hotbar.addEventListener("focusout", onBuildHover);
  return () => {
    hotbar.removeEventListener("click", onClick);
    hotbar.removeEventListener("pointerover", onBuildHover);
    hotbar.removeEventListener("pointerleave", onBuildHover);
    hotbar.removeEventListener("focusin", onBuildHover);
    hotbar.removeEventListener("focusout", onBuildHover);
    hideBuildCostTip();
    hotbarRoom = undefined;
  };
}

function ownedBuildingCount(type: string): number {
  const room = hotbarRoom;
  if (!room) {
    return 0;
  }
  let count = 0;
  room.state.buildings?.forEach((building: { type?: string; partyId?: string; ownerId?: string }) => {
    if (building.type === type && isLocalPartyBuilding(room, building)) {
      count += 1;
    }
  });
  return count;
}

function paintHotbarIcons(): void {
  const toolButtons = document.querySelectorAll<HTMLButtonElement>("#hotbar [data-tool]");
  for (const button of toolButtons) {
    const tool = button.dataset.tool;
    const canvas = button.querySelector("canvas");
    if (!(canvas instanceof HTMLCanvasElement) || !tool) {
      continue;
    }
    if (tool === "automaticRifle" || tool === "beamSaber" || tool === "bazooka" || tool === "sniper") {
      drawMechWeaponIcon(canvas, tool, 48);
      continue;
    }
    if (tool === "bazooka") {
      drawFireballIcon(canvas, 36);
      continue;
    }
    drawAtlasFrame(canvas, lookupWeaponVisual(toolFrameId(tool)).frame, 36);
  }
  const buildButtons = document.querySelectorAll<HTMLButtonElement>("#hotbar [data-build]");
  for (const button of buildButtons) {
    const type = button.dataset.build;
    const canvas = button.querySelector("canvas");
    if (!(canvas instanceof HTMLCanvasElement) || !type || !isBuildingType(type)) {
      continue;
    }
    drawBuildingIcon(canvas, buildingVisualId(type, 1), 54);
  }
}

function toolFrameId(tool: string): string {
  if (tool === "potion") {
    return GAME_CONFIG.ITEMS.potion.visualId;
  }
  if (isWeaponType(tool)) {
    return weaponVisualId(tool);
  }
  return GAME_CONFIG.WEAPONS.pickaxe.visualId;
}

function syncHotbarChrome(): void {
  const modeEl = document.getElementById("hotbar-mode");
  if (modeEl) {
    modeEl.textContent = "Weapons";
  }

  const toolRow = document.getElementById("tool-row");
  const buildRow = document.getElementById("build-row");
  toolRow?.classList.toggle("inactive", hotbarMode !== "WEAPONS");
  buildRow?.classList.toggle("inactive", hotbarMode !== "BUILDINGS");

  const sword = swordUnlocked();
  const bow = bowUnlocked();
  const hammer = hammerUnlocked();
  const fireball = fireballUnlocked();
  const spear = spearUnlocked();
  const staff = staffUnlocked();
  const toolButtons = document.querySelectorAll<HTMLButtonElement>("#hotbar [data-tool]");
  for (const button of toolButtons) {
    const tool = button.dataset.tool;
    if (tool && toolComingSoon(tool)) {
      button.classList.toggle("locked", true);
      button.disabled = true;
    } else if (tool === "automaticRifle") {
      button.classList.toggle("locked", !bow);
      button.disabled = !bow;
    } else if (tool === "beamSaber") {
      button.classList.toggle("locked", !sword);
      button.disabled = !sword;
    } else if (tool === "hammer") {
      button.classList.toggle("locked", !hammer);
      button.disabled = !hammer;
    } else if (tool === "bazooka") {
      button.classList.toggle("locked", !fireball);
      button.disabled = !fireball;
    } else if (tool === "spear") {
      button.classList.toggle("locked", !spear);
      button.disabled = !spear;
    } else if (tool === "sniper") {
      button.classList.toggle("locked", !staff);
      button.disabled = !staff;
    }
    if (tool === "potion") {
      const maxStack = GAME_CONFIG.ITEMS.potion.maxStack;
      const count = button.querySelector(".hotbar-count");
      if (count) {
        count.textContent = `${potionCount}/${maxStack}`;
      }
      button.classList.toggle("locked", potionCount <= 0);
      button.disabled = potionCount <= 0;
    }
    if (tool === "bazooka" || tool === "sniper") {
      const shots = tool === "bazooka" ? fireballShots : staffShots;
      const count = button.querySelector(".hotbar-count");
      if (count) {
        count.textContent = `${shots}/${GAME_CONFIG.CONSUMABLES.WEAPON_SHOTS}`;
      }
    }
    const levelBadge = button.querySelector(".hotbar-level");
    if (levelBadge && tool && isWeaponType(tool)) {
      const owned =
        tool === "pickaxe" ||
        (tool === "automaticRifle" && bow) ||
        (tool === "beamSaber" && sword) ||
        (tool === "hammer" && hammer) ||
        (tool === "bazooka" && fireball) ||
        (tool === "spear" && spear) ||
        (tool === "sniper" && staff && !toolComingSoon("sniper"));
      levelBadge.textContent = owned ? `Lvl: ${weaponLevels[tool] ?? 1}` : "";
    }
    const selected =
      (tool === "pickaxe" && activeTool === "PICKAXE") ||
      (tool === "automaticRifle" && activeTool === "AUTOMATIC_RIFLE") ||
      (tool === "beamSaber" && activeTool === "BEAM_SABER") ||
      (tool === "hammer" && activeTool === "HAMMER") ||
      (tool === "bazooka" && activeTool === "BAZOOKA") ||
      (tool === "spear" && activeTool === "SPEAR") ||
      (tool === "sniper" && activeTool === "SNIPER") ||
      (tool === "potion" && activeTool === "POTION");
    button.classList.toggle("selected", selected);
  }

  if (selectedType === BuildingType.TAR_PIT) {
    selectedType = castleOwned ? BuildingType.ARROW_TOWER : BuildingType.CASTLE;
    selectBuildingType(selectedType);
  }

  const buildButtons = document.querySelectorAll<HTMLButtonElement>("#hotbar [data-build]");
  for (const button of buildButtons) {
    const type = button.dataset.build;
    const comingSoon = type === BuildingType.TAR_PIT;
    const atMax = Boolean(type && isBuildingType(type) && ownedBuildingCount(type) >= buildingLimit(type));
    const locked = comingSoon || (type !== BuildingType.CASTLE && !castleOwned) || atMax;
    button.classList.toggle("locked", locked);
    button.disabled = locked;
    if (type && isBuildingType(type)) {
      const count = button.querySelector(".hotbar-count");
      if (count) {
        count.textContent = `${ownedBuildingCount(type)}/${buildingLimit(type)}`;
        count.classList.toggle("at-max", atMax);
      }
    }
    button.classList.toggle("selected", type === selectedType);
  }
}

function toolComingSoon(tool: string): boolean {
  return shopItemComingSoon(tool);
}

function flashWeaponGain(tool: string): void {
  if (queuedWeaponFlash.has(tool)) {
    return;
  }
  queuedWeaponFlash.add(tool);
  requestAnimationFrame(() => {
    queuedWeaponFlash.delete(tool);
    flashToolSlot(tool);
    flashShopWeapon(tool);
  });
}

function showBuildCostTip(button: HTMLButtonElement): void {
  const type = button.dataset.build;
  if (!type || !isBuildingType(type) || hotbarMode !== "BUILDINGS") {
    hideBuildCostTip();
    return;
  }
  const stats = buildingLevelStats(type, 1);
  const tip = ensureCostTip();
  const name = tip.querySelector(".hotbar-cost-name");
  const row = tip.querySelector(".hotbar-cost-row");
  if (name) {
    name.textContent = buildingDisplayName(type);
  }
  if (row instanceof HTMLElement) {
    if (type === BuildingType.TAR_PIT) {
      row.replaceChildren();
      row.textContent = "Coming soon...";
    } else {
      paintCostRow(row, { wood: stats.wood, stone: stats.stone, gold: stats.gold });
      if (!row.childElementCount) {
        row.textContent = "Free";
      }
    }
  }
  tip.hidden = false;
  const rect = button.getBoundingClientRect();
  const tipRect = tip.getBoundingClientRect();
  const left = Math.min(
    window.innerWidth - tipRect.width - 8,
    Math.max(8, rect.left + rect.width / 2 - tipRect.width / 2),
  );
  tip.style.left = `${left}px`;
  tip.style.top = `${Math.max(8, rect.top - tipRect.height - 8)}px`;
}

function hideBuildCostTip(): void {
  if (costTip) {
    costTip.hidden = true;
  }
}

function ensureCostTip(): HTMLElement {
  if (costTip) {
    return costTip;
  }
  const tip = document.createElement("div");
  tip.id = "hotbar-cost-tip";
  tip.setAttribute("role", "tooltip");
  tip.hidden = true;
  const name = document.createElement("div");
  name.className = "hotbar-cost-name";
  const row = document.createElement("div");
  row.className = "hotbar-cost-row";
  tip.append(name, row);
  document.body.appendChild(tip);
  costTip = tip;
  return tip;
}

function flashToolSlot(tool: string): void {
  const button = document.querySelector<HTMLButtonElement>(`#hotbar [data-tool="${tool}"]`);
  if (!button) {
    return;
  }
  button.classList.remove("slot-flash");
  void button.offsetWidth;
  button.classList.add("slot-flash");
  window.setTimeout(() => {
    button.classList.remove("slot-flash");
  }, 1200);
}

