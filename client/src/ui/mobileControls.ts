const STORAGE_KEY = "mobileControls";
const DEADZONE = 0.18;

let enabled = false;
let moveX = 0;
let moveY = 0;
let actionHeld = false;
let stickPointer: number | undefined;
let actionPointer: number | undefined;

export function devicePrefersMobile(): boolean {
  if (window.matchMedia("(hover: none) and (pointer: coarse)").matches) {
    return true;
  }
  return navigator.maxTouchPoints > 0 && window.matchMedia("(pointer: coarse)").matches;
}

export function isMobileControlsEnabled(): boolean {
  return enabled;
}

export function getMobileMove(): { moveX: number; moveY: number } {
  if (!enabled) {
    return { moveX: 0, moveY: 0 };
  }
  return { moveX, moveY };
}

export function isMobileActionHeld(): boolean {
  return enabled && actionHeld;
}

export function isMobileHudTarget(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest("#mobile-hud"));
}

export function startMobileControls(): void {
  enabled = readEnabled();
  applyEnabled();
  const toggle = document.getElementById("mobile-controls-toggle");
  if (toggle instanceof HTMLInputElement) {
    toggle.checked = enabled;
    toggle.addEventListener("change", () => {
      enabled = toggle.checked;
      writeEnabled(enabled);
      applyEnabled();
    });
  }
  bindStick();
  bindAction();
}

function readEnabled(): boolean {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "1") {
      return true;
    }
    if (saved === "0") {
      return false;
    }
  } catch {
    /* ignore quota / private mode */
  }
  return devicePrefersMobile();
}

function writeEnabled(next: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
  } catch {
    /* ignore quota / private mode */
  }
}

function applyEnabled(): void {
  document.body.classList.toggle("mobile-controls", enabled);
  const toggle = document.getElementById("mobile-controls-toggle");
  if (toggle instanceof HTMLInputElement) {
    toggle.checked = enabled;
  }
  if (!enabled) {
    resetStick();
    actionHeld = false;
    actionPointer = undefined;
    const action = document.getElementById("mobile-action");
    action?.classList.remove("held");
  }
}

function bindStick(): void {
  const stick = document.getElementById("mobile-stick");
  if (!(stick instanceof HTMLElement)) {
    return;
  }
  const onDown = (event: PointerEvent): void => {
    if (!enabled || stickPointer !== undefined) {
      return;
    }
    event.preventDefault();
    stickPointer = event.pointerId;
    stick.setPointerCapture(event.pointerId);
    setStickFromEvent(stick, event);
  };
  const onMove = (event: PointerEvent): void => {
    if (event.pointerId !== stickPointer) {
      return;
    }
    event.preventDefault();
    setStickFromEvent(stick, event);
  };
  const onUp = (event: PointerEvent): void => {
    if (event.pointerId !== stickPointer) {
      return;
    }
    if (stick.hasPointerCapture(event.pointerId)) {
      stick.releasePointerCapture(event.pointerId);
    }
    resetStick();
  };
  stick.addEventListener("pointerdown", onDown);
  stick.addEventListener("pointermove", onMove);
  stick.addEventListener("pointerup", onUp);
  stick.addEventListener("pointercancel", onUp);
}

function bindAction(): void {
  const action = document.getElementById("mobile-action");
  if (!(action instanceof HTMLElement)) {
    return;
  }
  const onDown = (event: PointerEvent): void => {
    if (!enabled || actionPointer !== undefined) {
      return;
    }
    event.preventDefault();
    actionPointer = event.pointerId;
    actionHeld = true;
    action.classList.add("held");
    action.setPointerCapture(event.pointerId);
  };
  const onUp = (event: PointerEvent): void => {
    if (event.pointerId !== actionPointer) {
      return;
    }
    if (action.hasPointerCapture(event.pointerId)) {
      action.releasePointerCapture(event.pointerId);
    }
    actionPointer = undefined;
    actionHeld = false;
    action.classList.remove("held");
  };
  action.addEventListener("pointerdown", onDown);
  action.addEventListener("pointerup", onUp);
  action.addEventListener("pointercancel", onUp);
}

function setStickFromEvent(stick: HTMLElement, event: PointerEvent): void {
  const rect = stick.getBoundingClientRect();
  const radius = Math.max(8, Math.min(rect.width, rect.height) / 2);
  const dx = event.clientX - (rect.left + rect.width / 2);
  const dy = event.clientY - (rect.top + rect.height / 2);
  const dist = Math.hypot(dx, dy);
  const clamped = dist > radius && dist > 0 ? radius / dist : 1;
  const nx = (dx * clamped) / radius;
  const ny = (dy * clamped) / radius;
  const live = Math.hypot(nx, ny) < DEADZONE;
  moveX = live ? 0 : nx;
  moveY = live ? 0 : ny;
  const knob = document.getElementById("mobile-stick-knob");
  if (knob instanceof HTMLElement) {
    knob.style.transform = `translate(-50%, -50%) translate(${nx * radius}px, ${ny * radius}px)`;
  }
}

function resetStick(): void {
  stickPointer = undefined;
  moveX = 0;
  moveY = 0;
  const knob = document.getElementById("mobile-stick-knob");
  if (knob instanceof HTMLElement) {
    knob.style.transform = "translate(-50%, -50%)";
  }
}
