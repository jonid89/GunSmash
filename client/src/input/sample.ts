import {
  BuildingType,
  GAME_CONFIG,
  MESSAGE,
  aimFromWeaponMuzzle,
  clampToMap,
  isRangedWeapon,
  snapToGrid,
  type BuildIntent,
  type PlayerInput,
} from "@gunsmash/shared";
import type { Room } from "@colyseus/sdk";
import type { Container } from "pixi.js";
import {
  activeToolWeaponId,
  getActiveTool,
  getHotbarMode,
  getSelectedBuilding,
  setActiveTool,
  setSelectedBuilding,
} from "../ui/buildHotbar";
import {
  closeBuildingContext,
  consumeSellIntent,
  consumeUpgradeIntent,
  openBuildingContext,
  ownedBuildingAt,
  queueSellAt,
  queueUpgradeAt,
  upgradeFailReason,
} from "../ui/buildingContext";
import { showBuildFail } from "../ui/buildFail";
import { noteTutorialAction } from "../ui/tutorial";
import { playLocal, SFX } from "../audio";
import { canPlaceBuildingAt, placeFailReason } from "../render/buildRules";
import { findPlayerView } from "../render/views/PlayerView";
import { predictLocalCombat } from "../render/shotVfx";
import {
  getMobileMove,
  isMobileActionHeld,
  isMobileControlsEnabled,
  isMobileHudTarget,
} from "../ui/mobileControls";

const pressed = new Set<string>();
const GRID_SIZE = GAME_CONFIG.WORLD.GRID_SIZE;
let previewCell = { x: 0, y: 0 };
let pointerX = window.innerWidth / 2;
let pointerY = window.innerHeight / 2;
let lastAim = 0;
const LONG_PRESS_MS = 450;
const LONG_PRESS_SLOP = 14;

export function getBuildPreviewCell(): { x: number; y: number } {
  return previewCell;
}

export function getMoveAxes(): { moveX: number; moveY: number } {
  return sampleMove();
}

export function getPointerAim(room: Room, world: Container): number {
  const { moveX, moveY } = sampleMove();
  return sampleAim(room, world, moveX, moveY);
}

export function startInputDispatch(room: Room, world: Container, fx: Container): () => void {
  let toolHeld = false;
  let isPainting = false;
  let lastPaintCell: { x: number; y: number } | undefined;
  const paintQueue: BuildIntent[] = [];

  const pointerCell = () => {
    const worldPos = world.toLocal({ x: pointerX, y: pointerY });
    const snapped = snapToGrid(worldPos.x, worldPos.y);
    previewCell = clampToMap(snapped.x, snapped.y);
    return previewCell;
  };

  const enqueuePaint = (cell: { x: number; y: number }, paintStroke: boolean) => {
    const type = getSelectedBuilding();
    if (paintStroke && type === BuildingType.CASTLE) {
      return;
    }
    const from = lastPaintCell;
    lastPaintCell = cell;
    if (!from) {
      pushPaint(type, cell);
      return;
    }
    for (const step of cellsAlongGrid(from, cell)) {
      pushPaint(type, step);
    }
  };

  const pushPaint = (type: BuildIntent["type"], cell: { x: number; y: number }) => {
    const last = paintQueue[paintQueue.length - 1];
    if (last && last.x === cell.x && last.y === cell.y && last.type === type) {
      return;
    }
    const blocked = placeFailReason(room, type, cell.x, cell.y);
    if (blocked || !canPlaceBuildingAt(room, type, cell.x, cell.y)) {
      if (blocked) {
        showBuildFail(blocked);
      }
      return;
    }
    paintQueue.push({ type, x: cell.x, y: cell.y });
  };

  const paintFromPointer = (stroke: boolean) => {
    enqueuePaint(pointerCell(), stroke);
  };

  const queueSell = () => {
    const cell = pointerCell();
    queueSellAt(cell.x, cell.y);
  };

  let seq = 0;
  let lastSent: PlayerInput | undefined;
  let longPressTimer = 0;
  let longPressOrigin = { x: 0, y: 0 };
  const flushInput = (combat: boolean): void => {
    const { moveX, moveY } = sampleMove();
    const usingTool = toolHeld || pressed.has("Space") || isMobileActionHeld();
    const tool = getActiveTool();
    const input: PlayerInput = {
      seq: seq + 1,
      moveX,
      moveY,
      aim: sampleAim(room, world, moveX, moveY),
      isShooting: usingTool && (tool === "AUTOMATIC_RIFLE" || tool === "BAZOOKA" || tool === "SNIPER"),
      isHarvesting: usingTool && tool === "PICKAXE",
      isMelee: usingTool && (tool === "BEAM_SABER" || tool === "HAMMER" || tool === "SPEAR"),
      isUsingPotion: usingTool && tool === "POTION",
      weapon: activeToolWeaponId(tool) as PlayerInput["weapon"],
      bits: 0,
    };
    const nextBuild = paintQueue.shift();
    if (nextBuild) {
      input.buildIntent = nextBuild;
    }
    const nextSell = consumeSellIntent();
    if (nextSell) {
      input.sellIntent = nextSell;
    }
    const nextUpgrade = consumeUpgradeIntent();
    if (nextUpgrade) {
      input.upgradeIntent = nextUpgrade;
    }
    const fighting =
      (room.state.matchPhase ?? GAME_CONFIG.MATCH.PHASE_FIGHTING) === GAME_CONFIG.MATCH.PHASE_FIGHTING;
    if (combat && fighting && (input.isShooting || input.isMelee || input.isHarvesting || input.isUsingPotion)) {
      const view = findPlayerView(room.sessionId);
      const pose = view ?? (room.state.players.get(room.sessionId) as { x?: number; y?: number } | undefined);
      predictLocalCombat(room, fx, input, pose?.x ?? 0, pose?.y ?? 0);
    }
    if (lastSent && sameInput(lastSent, input)) {
      return;
    }
    seq = input.seq;
    lastSent = input;
    room.send(MESSAGE.INPUT, input);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
      return;
    }
    releaseUiFocus();
    if (event.code === "KeyW" || event.code === "KeyA" || event.code === "KeyS" || event.code === "KeyD") {
      noteTutorialAction("move");
    }
    if (event.code === "Space") {
      event.preventDefault();
    }
    if (event.code === "KeyQ") {
      return;
    }
    if (event.code === "Digit1") {
      if (getHotbarMode() === "WEAPONS") {
        setActiveTool("AUTOMATIC_RIFLE");
      } else {
        setSelectedBuilding(BuildingType.ARROW_TOWER);
      }
    }
    if (event.code === "Digit2") {
      if (getHotbarMode() === "WEAPONS") {
        setActiveTool("BEAM_SABER");
      } else {
        setSelectedBuilding(BuildingType.CANNON_TOWER);
      }
    }
    if (event.code === "Digit3") {
      if (getHotbarMode() === "WEAPONS") {
        setActiveTool("BAZOOKA");
      } else {
        setSelectedBuilding(BuildingType.MAGE_TOWER);
      }
    }
    if (event.code === "Digit4") {
      if (getHotbarMode() === "WEAPONS") {
        setActiveTool("SNIPER");
      } else {
        setSelectedBuilding(BuildingType.WALL);
      }
    }
    if (event.code === "Digit5") {
      if (getHotbarMode() === "WEAPONS") {
        setActiveTool("SPEAR");
      } else {
        setSelectedBuilding(BuildingType.DOOR);
      }
    }
    if (event.code === "Digit6") {
      if (getHotbarMode() === "WEAPONS") {
        setActiveTool("BAZOOKA");
      } else {
        setSelectedBuilding(BuildingType.TAR_PIT);
      }
    }
    if (event.code === "Digit7") {
      if (getHotbarMode() === "WEAPONS") {
        setActiveTool("SNIPER");
      }
    }
    if (event.code === "Digit8") {
      if (getHotbarMode() === "WEAPONS") {
        setActiveTool("POTION");
      }
    }
    if (event.code === "KeyB") {
      lastPaintCell = undefined;
      const cell = pointerCell();
      if (notifyPlaceFail(room, getSelectedBuilding(), cell)) {
        return;
      }
      paintFromPointer(false);
    }
    if (event.code === "KeyT") {
      queueSell();
    }
    if (event.code === "KeyU") {
      const cell = pointerCell();
      const building = ownedBuildingAt(room, cell.x, cell.y);
      if (!building) {
        return;
      }
      const reason = upgradeFailReason(room, building);
      if (reason) {
        showBuildFail(reason);
        return;
      }
      queueUpgradeAt(cell.x, cell.y);
    }
    pressed.add(event.code);
    if (event.code === "Space") {
      flushInput(true);
    }
  };
  const onKeyUp = (event: KeyboardEvent) => {
    pressed.delete(event.code);
  };
  const clearLongPress = () => {
    if (longPressTimer) {
      window.clearTimeout(longPressTimer);
      longPressTimer = 0;
    }
  };
  const onPointerMove = (event: PointerEvent) => {
    if (isMobileHudTarget(event.target)) {
      return;
    }
    pointerX = event.clientX;
    pointerY = event.clientY;
    pointerCell();
    if (longPressTimer) {
      const dx = event.clientX - longPressOrigin.x;
      const dy = event.clientY - longPressOrigin.y;
      if (dx * dx + dy * dy > LONG_PRESS_SLOP * LONG_PRESS_SLOP) {
        clearLongPress();
      }
    }
    if (!isPainting || (event.buttons & 1) === 0) {
      return;
    }
    paintFromPointer(true);
  };
  const onPointerDown = (event: PointerEvent) => {
    if (isUiTarget(event.target) || isMobileHudTarget(event.target)) {
      return;
    }
    releaseUiFocus();
    if (isMobileControlsEnabled()) {
      event.preventDefault();
    }
    if (event.button === 2) {
      const cell = pointerCell();
      const building = ownedBuildingAt(room, cell.x, cell.y);
      if (building) {
        openBuildingContext(room, building, event.clientX, event.clientY);
      }
      return;
    }
    if (event.button === 0) {
      pointerX = event.clientX;
      pointerY = event.clientY;
      if (isMobileControlsEnabled()) {
        longPressOrigin = { x: event.clientX, y: event.clientY };
        clearLongPress();
        longPressTimer = window.setTimeout(() => {
          longPressTimer = 0;
          const cell = pointerCell();
          const building = ownedBuildingAt(room, cell.x, cell.y);
          if (building) {
            toolHeld = false;
            isPainting = false;
            openBuildingContext(room, building, event.clientX, event.clientY);
          }
        }, LONG_PRESS_MS);
      }
      if (getHotbarMode() === "BUILDINGS") {
        lastPaintCell = undefined;
        closeBuildingContext();
        const cell = pointerCell();
        if (notifyPlaceFail(room, getSelectedBuilding(), cell)) {
          return;
        }
        if (getSelectedBuilding() === BuildingType.CASTLE) {
          isPainting = false;
          paintFromPointer(false);
        } else {
          isPainting = true;
          paintFromPointer(true);
        }
        return;
      }
      toolHeld = true;
      noteTutorialAction("gather");
      flushInput(true);
      return;
    }
  };
  const onPointerUp = (event: PointerEvent) => {
    if (event.button !== 0 && event.pointerType !== "touch") {
      return;
    }
    clearLongPress();
    toolHeld = false;
    isPainting = false;
    lastPaintCell = undefined;
  };
  const onContextMenu = (event: Event) => {
    event.preventDefault();
  };
  const onBlur = () => {
    pressed.clear();
    toolHeld = false;
    isPainting = false;
    lastPaintCell = undefined;
    clearLongPress();
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);
  window.addEventListener("contextmenu", onContextMenu);
  window.addEventListener("blur", onBlur);

  const timer = window.setInterval(() => {
    flushInput(false);
  }, GAME_CONFIG.WORLD.TICK_MS);

  return () => {
    window.clearInterval(timer);
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointercancel", onPointerUp);
    window.removeEventListener("contextmenu", onContextMenu);
    window.removeEventListener("blur", onBlur);
    pressed.clear();
  };
}

function cellsAlongGrid(
  from: { x: number; y: number },
  to: { x: number; y: number },
): { x: number; y: number }[] {
  const x0 = from.x / GRID_SIZE;
  const y0 = from.y / GRID_SIZE;
  const x1 = to.x / GRID_SIZE;
  const y1 = to.y / GRID_SIZE;
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 0);
  if (steps < 1) {
    return [];
  }
  const cells: { x: number; y: number }[] = [];
  let prevX = from.x;
  let prevY = from.y;
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const cell = clampToMap(
      Math.round(x0 + (x1 - x0) * t) * GRID_SIZE,
      Math.round(y0 + (y1 - y0) * t) * GRID_SIZE,
    );
    if (cell.x === prevX && cell.y === prevY) {
      continue;
    }
    prevX = cell.x;
    prevY = cell.y;
    cells.push(cell);
  }
  return cells;
}

function notifyPlaceFail(room: Room, type: string, cell: { x: number; y: number }): boolean {
  const reason = placeFailReason(room, type, cell.x, cell.y);
  if (!reason) {
    return false;
  }
  playLocal(SFX.buildingCannotPlace);
  showBuildFail(reason);
  return true;
}

function releaseUiFocus(): void {
  const el = document.activeElement;
  if (
    !(el instanceof HTMLElement) ||
    el === document.body ||
    el instanceof HTMLInputElement ||
    el instanceof HTMLTextAreaElement
  ) {
    return;
  }
  el.blur();
}

function isUiTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target !== document.body && target.tagName !== "CANVAS";
}

function aimAtPointer(
  room: Room,
  world: Container,
  pointerX: number,
  pointerY: number,
): number {
  const view = findPlayerView(room.sessionId);
  const local = room.state.players?.get(room.sessionId) as
    | { x: number; y: number }
    | undefined;
  const pose = view ?? local;
  if (!pose) {
    return Math.atan2(
      pointerY - window.innerHeight / 2,
      pointerX - window.innerWidth / 2,
    );
  }
  const pointer = world.toLocal({ x: pointerX, y: pointerY });
  const weapon = activeToolWeaponId();
  if (isRangedWeapon(weapon)) {
    return aimFromWeaponMuzzle(pose.x, pose.y, weapon, pointer.x, pointer.y, lastAim);
  }
  const origin = world.toGlobal({ x: pose.x, y: pose.y });
  return Math.atan2(pointerY - origin.y, pointerX - origin.x);
}

function sampleMove(): { moveX: number; moveY: number } {
  let moveX = 0;
  let moveY = 0;
  if (pressed.has("KeyA")) {
    moveX -= 1;
  }
  if (pressed.has("KeyD")) {
    moveX += 1;
  }
  if (pressed.has("KeyW")) {
    moveY -= 1;
  }
  if (pressed.has("KeyS")) {
    moveY += 1;
  }
  const stick = getMobileMove();
  moveX += stick.moveX;
  moveY += stick.moveY;

  const length = Math.hypot(moveX, moveY);
  if (length > 1) {
    return { moveX: moveX / length, moveY: moveY / length };
  }
  return { moveX, moveY };
}

function sampleAim(room: Room, world: Container, moveX: number, moveY: number): number {
  if (!isMobileControlsEnabled()) {
    lastAim = aimAtPointer(room, world, pointerX, pointerY);
    return lastAim;
  }
  if (moveX !== 0 || moveY !== 0) {
    lastAim = Math.atan2(moveY, moveX);
  }
  return lastAim;
}

function sameInput(a: PlayerInput, b: PlayerInput): boolean {
  return (
    a.moveX === b.moveX &&
    a.moveY === b.moveY &&
    a.aim === b.aim &&
    a.isShooting === b.isShooting &&
    a.isHarvesting === b.isHarvesting &&
    a.isMelee === b.isMelee &&
    a.isUsingPotion === b.isUsingPotion &&
    a.weapon === b.weapon &&
    a.bits === b.bits &&
    sameBuild(a.buildIntent, b.buildIntent) &&
    samePoint(a.sellIntent, b.sellIntent) &&
    samePoint(a.upgradeIntent, b.upgradeIntent)
  );
}

function sameBuild(a: BuildIntent | undefined, b: BuildIntent | undefined): boolean {
  if (!a && !b) {
    return true;
  }
  return Boolean(a && b && a.type === b.type && a.x === b.x && a.y === b.y);
}

function samePoint(
  a: { x: number; y: number } | undefined,
  b: { x: number; y: number } | undefined,
): boolean {
  if (!a && !b) {
    return true;
  }
  return Boolean(a && b && a.x === b.x && a.y === b.y);
}
