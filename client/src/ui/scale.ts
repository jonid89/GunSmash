import { GAME_CONFIG } from "@nomadfort/shared";

let appliedSize = 0;

export function startUiScale(): void {
  applyUiScale();
  window.addEventListener("resize", applyUiScale);
}

export function syncUiScale(): void {
  applyUiScale();
}

export function hudRootPx(): number {
  if (appliedSize > 0) {
    return appliedSize;
  }
  return parseFloat(getComputedStyle(document.documentElement).fontSize) || GAME_CONFIG.UI.scale.large.fontSize;
}

function applyUiScale(): void {
  const size = pickFontSize();
  if (size === appliedSize) {
    return;
  }
  appliedSize = size;
  document.documentElement.style.fontSize = `${size}px`;
}

function pickFontSize(): number {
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
