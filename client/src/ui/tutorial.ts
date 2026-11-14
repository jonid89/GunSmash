import { BuildingType, nextBuildingLevel } from "@nomadfort/shared";
import type { Room } from "@colyseus/sdk";
import { fieldBind, getStateCallbacks } from "../net/colyseus";
import { BUILDING_STATS_FIELDS, listenFields, PLAYER_WALLET_FIELDS } from "../net/schemaMaps";
import { isLocalPartyBuilding } from "../net/party";
import { hideTutorialCue, showTutorialCue, startTutorialCues } from "../render/tutorialCues";

const BANNER_MS = 4500;
const GAP_MS = 5000;

type Step = "move" | "gather" | "build" | "upgrade";

const done: Record<Step, boolean> = {
  move: false,
  gather: false,
  build: false,
  upgrade: false,
};

const STEPS: { id: Step; text: string }[] = [
  { id: "move", text: "Press WASD to move" },
  { id: "gather", text: "Left click to gather resources" },
  { id: "build", text: "Press Q to activate building mode" },
  { id: "upgrade", text: "Right click on building to upgrade" },
];

let hint: HTMLElement | undefined;
let waitingFor: Step | undefined;
let timer = 0;
let started = false;
let tutorialRoom: Room | undefined;
let upgradePhase = false;

export function noteTutorialAction(step: Step): void {
  done[step] = true;
  if (waitingFor === step) {
    waitingFor = undefined;
    hideHint();
    scheduleNext(STEPS.findIndex((entry) => entry.id === step) + 1);
  }
}

export function startOnboarding(room: Room): void {
  if (started) {
    return;
  }
  started = true;
  tutorialRoom = room;
  startTutorialCues(room.sessionId);
  watchUpgradeHint(room);
  const el = document.getElementById("tutorial-hint");
  if (el instanceof HTMLElement) {
    hint = el;
  }
  window.setTimeout(() => {
    scheduleNext(0);
  }, BANNER_MS);
}

function scheduleNext(index: number): void {
  window.clearTimeout(timer);
  waitingFor = undefined;
  hideHint();
  const step = STEPS[index];
  if (!step) {
    return;
  }
  timer = window.setTimeout(() => {
    if (step.id === "upgrade") {
      upgradePhase = true;
      refreshUpgradeHint();
      return;
    }
    if (done[step.id]) {
      scheduleNext(index + 1);
      return;
    }
    waitingFor = step.id;
    showHint(step.text, step.id);
  }, GAP_MS);
}

function showHint(text: string, step: Step): void {
  if (!hint) {
    return;
  }
  hint.textContent = text;
  hint.hidden = false;
  showTutorialCue(step);
}

function hideHint(): void {
  hideTutorialCue();
  if (hint) {
    hint.hidden = true;
  }
}

function watchUpgradeHint(room: Room): void {
  const callbacks = getStateCallbacks(room);
  const bind = fieldBind(callbacks);
  const player = room.state.players?.get(room.sessionId);
  listenFields(bind, player, PLAYER_WALLET_FIELDS, refreshUpgradeHint);
  const buildings = callbacks(room.state).buildings;
  const watchBuilding = (building: { type?: string; level?: number }): void => {
    listenFields(bind, building, BUILDING_STATS_FIELDS, refreshUpgradeHint);
  };
  buildings?.onAdd(watchBuilding);
  buildings?.onRemove(refreshUpgradeHint);
  room.state.buildings?.forEach(watchBuilding);
}

function refreshUpgradeHint(): void {
  if (!upgradePhase || done.upgrade) {
    return;
  }
  if (castleAlreadyUpgraded()) {
    done.upgrade = true;
    waitingFor = undefined;
    hideHint();
    return;
  }
  if (castleUpgradeAffordable()) {
    waitingFor = "upgrade";
    if (!hint || hint.hidden) {
      showHint("Right click on building to upgrade", "upgrade");
    }
    return;
  }
  waitingFor = "upgrade";
  hideHint();
}

function castleAlreadyUpgraded(): boolean {
  const castle = localCastle();
  return !!castle && (castle.level ?? 1) > 1;
}

function castleUpgradeAffordable(): boolean {
  const room = tutorialRoom;
  const castle = localCastle();
  if (!room || !castle || (castle.level ?? 1) !== 1) {
    return false;
  }
  const next = nextBuildingLevel(BuildingType.CASTLE, 1);
  const player = room.state.players?.get(room.sessionId) as
    | { wood?: number; stone?: number; gold?: number }
    | undefined;
  if (!next || !player) {
    return false;
  }
  return (
    (player.wood ?? 0) >= next.stats.wood &&
    (player.stone ?? 0) >= next.stats.stone &&
    (player.gold ?? 0) >= next.stats.gold
  );
}

function localCastle(): { level?: number } | undefined {
  const room = tutorialRoom;
  if (!room) {
    return undefined;
  }
  let found: { level?: number } | undefined;
  room.state.buildings?.forEach((building: { type?: string; level?: number; partyId?: string; ownerId?: string }) => {
    if (building.type === BuildingType.CASTLE && isLocalPartyBuilding(room, building)) {
      found = building;
    }
  });
  return found;
}

const KEEP_UNLOCKS_MS = 4500;
let keepUnlocksTimer = 0;

export function showKeepUnlocksHint(): void {
  const el = document.getElementById("keep-unlocks-hint");
  if (!(el instanceof HTMLElement)) {
    return;
  }
  el.textContent = "Sign up to keep your unlocks";
  el.hidden = false;
  window.clearTimeout(keepUnlocksTimer);
  keepUnlocksTimer = window.setTimeout(() => {
    el.hidden = true;
  }, KEEP_UNLOCKS_MS);
}
