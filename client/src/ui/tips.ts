export function setControlsHintOpen(open: boolean): void {
  const hint = document.getElementById("controls-hint");
  if (!(hint instanceof HTMLElement)) {
    return;
  }
  hint.hidden = !open;
  document.getElementById("controls-toggle")?.classList.toggle("open", open);
}

export function startControlsHint(): void {
  const hint = document.getElementById("controls-hint");
  const close = document.getElementById("controls-hint-close");
  const toggle = document.getElementById("controls-toggle");
  if (!(hint instanceof HTMLElement)) {
    return;
  }
  setControlsHintOpen(true);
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
