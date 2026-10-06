const HINT_STORAGE_KEY = "zombs-controls-hint-closed";

export function startTips(): void {
  const hint = document.getElementById("controls-hint");
  const close = document.getElementById("controls-hint-close");
  if (hint instanceof HTMLElement) {
    if (window.localStorage.getItem(HINT_STORAGE_KEY) === "1") {
      hint.hidden = true;
    } else if (close instanceof HTMLButtonElement) {
      const onClose = (): void => {
        hint.hidden = true;
        window.localStorage.setItem(HINT_STORAGE_KEY, "1");
        close.removeEventListener("click", onClose);
      };
      close.addEventListener("click", onClose);
    }
  }

  const banner = document.getElementById("spawn-banner");
  if (!(banner instanceof HTMLElement)) {
    return;
  }
  banner.hidden = false;
  window.setTimeout(() => {
    banner.hidden = true;
  }, 4500);
}
