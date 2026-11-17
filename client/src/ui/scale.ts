import { GAME_CONFIG } from "@nomadfort/shared";
import { devicePrefersMobile } from "./mobileControls";

let appliedSize = 0;

export function startUiScale(): void {
  applyAll();
  collapseBrowserChrome();
  window.addEventListener("resize", applyAll);
  window.addEventListener("orientationchange", onOrientation);
  window.visualViewport?.addEventListener("resize", applyAll);
  window.visualViewport?.addEventListener("scroll", applyAll);
  window.addEventListener("pointerdown", collapseBrowserChrome, { passive: true });
}

export function syncUiScale(): void {
  applyAll();
}

export function hudRootPx(): number {
  if (appliedSize > 0) {
    return appliedSize;
  }
  return parseFloat(getComputedStyle(document.documentElement).fontSize) || GAME_CONFIG.UI.scale.large.fontSize;
}

function applyAll(): void {
  applyViewportFrame();
  document.body.classList.toggle("mobile-ui", isCompactHud());
  applyUiScale();
}

function applyViewportFrame(): void {
  const shell = document.getElementById("app-shell");
  const vv = window.visualViewport;
  const width = Math.max(1, Math.round(vv?.width ?? window.innerWidth));
  const height = Math.max(1, Math.round(vv?.height ?? window.innerHeight));
  const left = Math.round(vv?.offsetLeft ?? 0);
  const top = Math.round(vv?.offsetTop ?? 0);
  const root = document.documentElement.style;
  root.setProperty("--vv-width", `${width}px`);
  root.setProperty("--vv-height", `${height}px`);
  root.setProperty("--vv-left", `${left}px`);
  root.setProperty("--vv-top", `${top}px`);
  if (!(shell instanceof HTMLElement)) {
    return;
  }
  shell.style.left = `${left}px`;
  shell.style.top = `${top}px`;
  shell.style.width = `${width}px`;
  shell.style.height = `${height}px`;
}

function onOrientation(): void {
  applyAll();
  window.setTimeout(collapseBrowserChrome, 150);
}

function collapseBrowserChrome(): void {
  const visualH = window.visualViewport?.height ?? window.innerHeight;
  const extra = Math.max(1, Math.round(window.innerHeight - visualH));
  window.scrollTo(0, extra);
}

function applyUiScale(): void {
  const size = pickFontSize();
  if (size === appliedSize) {
    return;
  }
  appliedSize = size;
  document.documentElement.style.fontSize = `${size}px`;
}

function isCompactHud(): boolean {
  return devicePrefersMobile() || window.innerWidth < 900 || window.innerHeight < 560;
}

function pickFontSize(): number {
  if (isCompactHud()) {
    return GAME_CONFIG.UI.mobileFontSize;
  }
  const width = window.innerWidth;
  const height = window.innerHeight;
  let best: number = GAME_CONFIG.UI.scale.xs.fontSize;
  for (const grade of Object.values(GAME_CONFIG.UI.scale)) {
    if (width >= grade.minWidth && height >= grade.minHeight && grade.fontSize > best) {
      best = grade.fontSize;
    }
  }
  return best;
}
