export function startControlsHint(): void {
  const hint = document.getElementById("controls-hint");
  const close = document.getElementById("controls-hint-close");
  if (!(hint instanceof HTMLElement)) {
    return;
  }
  hint.hidden = false;
  if (!(close instanceof HTMLButtonElement)) {
    return;
  }
  const onClose = (): void => {
    hint.hidden = true;
    close.removeEventListener("click", onClose);
  };
  close.addEventListener("click", onClose);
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
