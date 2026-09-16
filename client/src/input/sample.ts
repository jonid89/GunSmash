import { BuildingType, MESSAGE, TICK_MS, clampToMap, snapToGrid, type BuildIntent, type PlayerInput, type SellIntent, type UpgradeIntent } from "@zombs/shared";
import type { Room } from "@colyseus/sdk";
import type { Container } from "pixi.js";
import { setBuildSelection } from "../ui/hud";

const pressed = new Set<string>();

export function startInputDispatch(room: Room, world: Container): () => void {
  let pointerX = window.innerWidth / 2;
  let pointerY = window.innerHeight / 2;
  let isShooting = false;
  let selectedType: (typeof BuildingType)[keyof typeof BuildingType] =
    BuildingType.WALL;
  let pendingBuild: BuildIntent | undefined;
  let pendingSell: SellIntent | undefined;
  let pendingUpgrade: UpgradeIntent | undefined;

  const pointerWorld = () => {
    const worldPos = world.toLocal({ x: pointerX, y: pointerY });
    const snapped = snapToGrid(worldPos.x, worldPos.y);
    return clampToMap(snapped.x, snapped.y);
  };

  const queueBuild = () => {
    const clamped = pointerWorld();
    pendingBuild = { type: selectedType, x: clamped.x, y: clamped.y };
  };

  const queueSell = () => {
    pendingSell = pointerWorld();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (
      event.target instanceof HTMLInputElement ||
      event.target instanceof HTMLTextAreaElement
    ) {
      return;
    }
    if (event.code === "Space") {
      event.preventDefault();
    }
    if (event.code === "Digit1") {
      selectedType = BuildingType.STASH;
      setBuildSelection("Stash");
    }
    if (event.code === "Digit2") {
      selectedType = BuildingType.WALL;
      setBuildSelection("Wall");
    }
    if (event.code === "Digit3") {
      selectedType = BuildingType.TOWER;
      setBuildSelection("Tower");
    }
    if (event.code === "KeyB") {
      queueBuild();
    }
    if (event.code === "KeyE") {
      queueSell();
    }
    if (event.code === "KeyU") {
      pendingUpgrade = pointerWorld();
    }
    pressed.add(event.code);
  };
  const onKeyUp = (event: KeyboardEvent) => {
    pressed.delete(event.code);
  };
  const onPointerMove = (event: PointerEvent) => {
    pointerX = event.clientX;
    pointerY = event.clientY;
  };
  const onPointerDown = (event: PointerEvent) => {
    if (event.button === 0) {
      isShooting = true;
    }
    if (event.button === 2) {
      event.preventDefault();
      queueBuild();
    }
  };
  const onPointerUp = (event: PointerEvent) => {
    if (event.button === 0) {
      isShooting = false;
    }
  };
  const onContextMenu = (event: Event) => {
    event.preventDefault();
  };
  const onBlur = () => {
    pressed.clear();
    isShooting = false;
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("contextmenu", onContextMenu);
  window.addEventListener("blur", onBlur);

  let seq = 0;
  const timer = window.setInterval(() => {
    seq += 1;
    const { moveX, moveY } = sampleMove();
    const input: PlayerInput = {
      seq,
      moveX,
      moveY,
      aim: aimAtPointer(room, world, pointerX, pointerY),
      isShooting,
      isHarvesting: pressed.has("Space"),
      bits: 0,
    };
    if (pendingBuild) {
      input.buildIntent = pendingBuild;
      pendingBuild = undefined;
    }
    if (pendingSell) {
      input.sellIntent = pendingSell;
      pendingSell = undefined;
    }
    if (pendingUpgrade) {
      input.upgradeIntent = pendingUpgrade;
      pendingUpgrade = undefined;
    }
    room.send(MESSAGE.INPUT, input);
  }, TICK_MS);

  return () => {
    window.clearInterval(timer);
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("contextmenu", onContextMenu);
    window.removeEventListener("blur", onBlur);
    pressed.clear();
  };
}

function aimAtPointer(
  room: Room,
  world: Container,
  pointerX: number,
  pointerY: number,
): number {
  const local = room.state.players?.get(room.sessionId) as
    | { x: number; y: number }
    | undefined;
  if (!local) {
    return Math.atan2(
      pointerY - window.innerHeight / 2,
      pointerX - window.innerWidth / 2,
    );
  }
  const origin = world.toGlobal({ x: local.x, y: local.y });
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

  const length = Math.hypot(moveX, moveY);
  if (length > 1) {
    return { moveX: moveX / length, moveY: moveY / length };
  }
  return { moveX, moveY };
}
