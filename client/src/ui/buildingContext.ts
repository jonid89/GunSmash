import type { Room } from "@colyseus/sdk";
import type { Container } from "pixi.js";
import {
  BuildingType,
  GAME_CONFIG,
  buildingDisplayName,
  buildingLevelStats,
  buildingOccupiesCell,
  isBuildingType,
  nextBuildingLevel,
  castleGoldPerSecond,
  type SellIntent,
  type UpgradeIntent,
} from "@nomadfort/shared";
import { fieldBind, getStateCallbacks } from "../net/colyseus";
import { BUILDING_STATS_FIELDS, listenFields, PLAYER_BUILD_MENU_FIELDS } from "../net/schemaMaps";
import { isLocalPartyBuilding } from "../net/party";
import { hideBuildingRange, initRangeOverlay, showBuildingRange } from "../render/rangeOverlay";
import { paintCostButton } from "./costIcons";
import { showBuildFail } from "./buildFail";

let pendingSell: SellIntent | undefined;
let pendingUpgrade: UpgradeIntent | undefined;

type BuildingRecord = {
  id?: string;
  type?: string;
  x?: number;
  y?: number;
  hp?: number;
  level?: number;
  ownerId?: string;
  partyId?: string;
};

let contextRoom: Room | undefined;
let selected: BuildingRecord | undefined;
let openAt = { x: 0, y: 0 };

export function queueSellAt(x: number, y: number): void {
  pendingSell = { x, y };
}

export function queueUpgradeAt(x: number, y: number): void {
  pendingUpgrade = { x, y };
}

export function upgradeFailReason(room: Room, building: BuildingRecord): string | undefined {
  const type = building.type ?? "";
  if (!isBuildingType(type)) {
    return "Can't place here";
  }
  const next = nextBuildingLevel(type, building.level ?? 1);
  if (!next) {
    return "Max level";
  }
  if (type !== BuildingType.CASTLE && next.level > localCastleLevel(room)) {
    return "Need castle upgrade";
  }
  const player = room.state.players?.get(room.sessionId) as
    | { wood?: number; stone?: number; gold?: number }
    | undefined;
  if (
    (player?.wood ?? 0) < next.stats.wood ||
    (player?.stone ?? 0) < next.stats.stone ||
    (player?.gold ?? 0) < next.stats.gold
  ) {
    return "Not enough resources";
  }
  return undefined;
}

export function consumeSellIntent(): SellIntent | undefined {
  const next = pendingSell;
  pendingSell = undefined;
  return next;
}

export function consumeUpgradeIntent(): UpgradeIntent | undefined {
  const next = pendingUpgrade;
  pendingUpgrade = undefined;
  return next;
}

export function ownedBuildingAt(room: Room, x: number, y: number): BuildingRecord | undefined {
  let match: BuildingRecord | undefined;
  room.state.buildings?.forEach((building: BuildingRecord) => {
    if (!isLocalPartyBuilding(room, building)) {
      return;
    }
    if (typeof building.x !== "number" || typeof building.y !== "number") {
      return;
    }
    if (buildingOccupiesCell(x, y, building.x, building.y, building.type ?? "")) {
      match = building;
    }
  });
  return match;
}

export function startBuildingContext(room: Room, world: Container): () => void {
  contextRoom = room;
  initRangeOverlay(world);
  const panel = document.getElementById("building-context");
  const close = document.getElementById("building-context-close");
  const sell = document.getElementById("building-context-sell");
  if (!(panel instanceof HTMLElement)) {
    return () => {};
  }

  const onClose = (): void => {
    closeBuildingContext();
  };
  const onSell = (): void => {
    if (!(sell instanceof HTMLButtonElement) || sell.disabled || !selected) {
      return;
    }
    if (typeof selected.x !== "number" || typeof selected.y !== "number") {
      return;
    }
    queueSellAt(selected.x, selected.y);
  };
  const onPointerDown = (event: PointerEvent): void => {
    if (panel.hidden) {
      return;
    }
    if (event.target instanceof Node && panel.contains(event.target)) {
      return;
    }
    closeBuildingContext();
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.code === "Escape" && !panel.hidden) {
      closeBuildingContext();
    }
  };

  const renderIfOpen = (): void => {
    if (!selected) {
      return;
    }
    const local = room.state.players?.get(room.sessionId) as { x?: number; y?: number } | undefined;
    if (
      local &&
      Math.hypot((local.x ?? 0) - openAt.x, (local.y ?? 0) - openAt.y) > 4
    ) {
      closeBuildingContext();
      return;
    }
    renderContext();
  };
  const callbacks = getStateCallbacks(room);
  const bind = fieldBind(callbacks);
  const player = room.state.players?.get(room.sessionId);
  listenFields(bind, player, PLAYER_BUILD_MENU_FIELDS, renderIfOpen);
  const buildings = callbacks(room.state).buildings;
  const watchBuilding = (building: BuildingRecord): void => {
    listenFields(bind, building, BUILDING_STATS_FIELDS, renderIfOpen);
  };
  buildings?.onAdd(watchBuilding);
  buildings?.onRemove(() => {
    if (selected?.id && !room.state.buildings?.get(selected.id)) {
      closeBuildingContext();
      return;
    }
    renderIfOpen();
  });
  room.state.buildings?.forEach(watchBuilding);

  close?.addEventListener("click", onClose);
  sell?.addEventListener("click", onSell);
  window.addEventListener("pointerdown", onPointerDown, true);
  window.addEventListener("keydown", onKey);

  return () => {
    close?.removeEventListener("click", onClose);
    sell?.removeEventListener("click", onSell);
    window.removeEventListener("pointerdown", onPointerDown, true);
    window.removeEventListener("keydown", onKey);
    closeBuildingContext();
    contextRoom = undefined;
  };
}

export function openBuildingContext(room: Room, building: BuildingRecord, clientX: number, clientY: number): void {
  contextRoom = room;
  selected = building;
  const panel = document.getElementById("building-context");
  if (!(panel instanceof HTMLElement)) {
    return;
  }
  panel.hidden = false;
  const local = room.state.players?.get(room.sessionId) as { x?: number; y?: number } | undefined;
  openAt = { x: local?.x ?? 0, y: local?.y ?? 0 };
  placePanel(panel, clientX, clientY);
  renderContext();
}

export function closeBuildingContext(): void {
  selected = undefined;
  hideBuildingRange();
  const panel = document.getElementById("building-context");
  if (panel instanceof HTMLElement) {
    panel.hidden = true;
  }
}

function renderContext(): void {
  const room = contextRoom;
  const building = selected;
  const nameEl = document.getElementById("building-context-name");
  const currentEl = document.getElementById("building-context-current");
  const nextEl = document.getElementById("building-context-next");
  const sell = document.getElementById("building-context-sell");
  if (!room || !building || !(currentEl instanceof HTMLElement) || !(nextEl instanceof HTMLElement)) {
    return;
  }
  const type = building.type ?? "";
  if (!isBuildingType(type)) {
    closeBuildingContext();
    return;
  }
  const live = building.id ? (room.state.buildings?.get(building.id) as BuildingRecord | undefined) : building;
  if (!live) {
    closeBuildingContext();
    return;
  }
  selected = live;
  const level = live.level ?? 1;
  const current = buildingLevelStats(type, level);
  if (nameEl) {
    nameEl.textContent = buildingDisplayName(type);
  }
  if (typeof live.x === "number" && typeof live.y === "number") {
    showBuildingRange(live.x, live.y, current.range);
  }
  currentEl.replaceChildren();
  currentEl.append(heading(`Current Level ${level}`), ...infoLines(type, current, live.hp, level));

  nextEl.replaceChildren();
  const next = nextBuildingLevel(type, level);
  if (!next) {
    nextEl.append(heading("Next Level"), line("Max level"));
  } else {
    nextEl.append(heading(`Next Level ${next.level}`), ...infoLines(type, next.stats, undefined, next.level));
    const upgrade = document.createElement("button");
    upgrade.type = "button";
    upgrade.id = "building-context-upgrade";
    const player = room.state.players?.get(room.sessionId) as
      | { wood?: number; stone?: number; gold?: number }
      | undefined;
    const castleLevel = localCastleLevel(room);
    const gated = type !== BuildingType.CASTLE && next.level > castleLevel;
    const unaffordable =
      (player?.wood ?? 0) < next.stats.wood ||
      (player?.stone ?? 0) < next.stats.stone ||
      (player?.gold ?? 0) < next.stats.gold;
    if (gated) {
      upgrade.textContent = `Need Castle Lvl ${next.level}.`;
    } else {
      paintCostButton(
        upgrade,
        "(U) Upgrade",
        {
          wood: next.stats.wood,
          stone: next.stats.stone,
          gold: next.stats.gold,
        },
        { stacked: true },
      );
    }
    upgrade.disabled = gated || unaffordable;
    const wrap = document.createElement("div");
    wrap.appendChild(upgrade);
    wrap.addEventListener("click", () => {
      if (typeof live.x !== "number" || typeof live.y !== "number") {
        return;
      }
      if (gated) {
        showBuildFail("Need castle upgrade");
        return;
      }
      if (unaffordable) {
        showBuildFail("Not enough resources");
        return;
      }
      queueUpgradeAt(live.x, live.y);
    });
    nextEl.appendChild(wrap);
  }

  if (!(sell instanceof HTMLButtonElement)) {
    return;
  }
  if (type === BuildingType.CASTLE) {
    paintCostButton(sell, "(T) Sell", {});
    sell.disabled = true;
    return;
  }
  const refund = GAME_CONFIG.BUILDINGS.SELL_REFUND;
  paintCostButton(sell, "(T) Sell", {
    wood: Math.floor(current.wood * refund),
    stone: Math.floor(current.stone * refund),
    gold: Math.floor(current.gold * refund),
  });
  sell.disabled = false;
}

function heading(text: string): HTMLElement {
  const el = document.createElement("div");
  el.className = "building-context-title";
  el.textContent = text;
  return el;
}

function line(text: string): HTMLElement {
  const el = document.createElement("div");
  el.textContent = text;
  return el;
}

function infoLines(
  type: string,
  stats: ReturnType<typeof buildingLevelStats>,
  hp?: number,
  level = 1,
): HTMLElement[] {
  const rows = [line(hp !== undefined ? `HP ${Math.round(hp)}/${stats.maxHp}` : `HP ${stats.maxHp}`)];
  if (type === BuildingType.CASTLE) {
    rows.push(line(`Gold/s ${castleGoldPerSecond(level)}`));
  }
  if (stats.damage > 0) {
    rows.push(line(`Damage ${stats.damage}`));
    rows.push(line(`Cooldown ${stats.cooldown} ms`));
    rows.push(line(`Range ${stats.range}`));
  }
  if (stats.aoeRadius) {
    rows.push(line(`AoE ${stats.aoeRadius}`));
  }
  return rows;
}

function placePanel(panel: HTMLElement, clientX: number, clientY: number): void {
  panel.style.left = `${clientX + 12}px`;
  panel.style.top = `${clientY + 12}px`;
  const rect = panel.getBoundingClientRect();
  const pad = 8;
  const left = Math.min(Math.max(pad, clientX + 12), window.innerWidth - rect.width - pad);
  const top = Math.min(Math.max(pad, clientY + 12), window.innerHeight - rect.height - pad);
  panel.style.left = `${Math.max(pad, left)}px`;
  panel.style.top = `${Math.max(pad, top)}px`;
}

function localCastleLevel(room: Room): number {
  let level = 0;
  room.state.buildings?.forEach((building: BuildingRecord) => {
    if (building.type === BuildingType.CASTLE && isLocalPartyBuilding(room, building)) {
      level = Math.max(level, building.level ?? 1);
    }
  });
  return level;
}
