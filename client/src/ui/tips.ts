import { playLocal, SFX } from "../audio";

export function setControlsHintOpen(open: boolean): void {
  const hint = document.getElementById("controls-hint");
  const toggle = document.getElementById("settings-toggle");
  if (!(hint instanceof HTMLElement)) {
    return;
  }
  hint.hidden = !open;
  toggle?.classList.toggle("open", open);
  toggle?.setAttribute("aria-expanded", String(open));
}

export function startControlsHint(): void {
  const hint = document.getElementById("controls-hint");
  const close = document.getElementById("controls-hint-close");
  const toggle = document.getElementById("settings-toggle");
  if (!(hint instanceof HTMLElement)) {
    return;
  }
  setControlsHintOpen(false);
  const onClose = (): void => {
    setControlsHintOpen(false);
  };
  const onToggle = (): void => {
    setControlsHintOpen(hint.hasAttribute("hidden"));
  };
  close?.addEventListener("click", onClose);
  toggle?.addEventListener("click", onToggle);
}

let bannerTimer = 0;

export function startSpawnBanner(): void {
  showMatchBanner("FIGHT");
  playLocal(SFX.bossWaveStart);
}

export function showMatchBanner(text: string, ms = 2200): void {
  const banner = document.getElementById("spawn-banner");
  if (!(banner instanceof HTMLElement)) {
    return;
  }
  banner.textContent = text;
  banner.hidden = false;
  banner.style.animation = "none";
  void banner.offsetWidth;
  banner.style.animation = "";
  window.clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => {
    banner.hidden = true;
  }, ms);
}
