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

export function startSpawnBanner(): void {
  const banner = document.getElementById("spawn-banner");
  if (!(banner instanceof HTMLElement)) {
    return;
  }
  banner.hidden = false;
  window.setTimeout(() => {
    banner.hidden = true;
  }, 4500);
}
