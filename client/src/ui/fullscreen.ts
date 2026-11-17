type FullscreenEl = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

type FullscreenDoc = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

export function startFullscreenButton(): void {
  const button = document.getElementById("fullscreen-toggle");
  if (!(button instanceof HTMLButtonElement)) {
    return;
  }
  if (!canFullscreen()) {
    button.hidden = true;
    return;
  }
  syncFullscreenButton(button);
  button.addEventListener("click", () => {
    void toggleFullscreen();
  });
  document.addEventListener("fullscreenchange", () => {
    syncFullscreenButton(button);
  });
  document.addEventListener("webkitfullscreenchange", () => {
    syncFullscreenButton(button);
  });
}

function syncFullscreenButton(button: HTMLButtonElement): void {
  const on = isFullscreen();
  button.setAttribute("aria-pressed", on ? "true" : "false");
  document.body.classList.toggle("is-fullscreen", on);
}

async function toggleFullscreen(): Promise<void> {
  try {
    if (isFullscreen()) {
      await exitFullscreen();
      return;
    }
    await enterFullscreen();
  } catch {
    /* blocked by the browser, or already transitioning */
  }
}

function canFullscreen(): boolean {
  const el = document.documentElement as FullscreenEl;
  return typeof el.requestFullscreen === "function" || typeof el.webkitRequestFullscreen === "function";
}

function isFullscreen(): boolean {
  const doc = document as FullscreenDoc;
  return Boolean(document.fullscreenElement ?? doc.webkitFullscreenElement);
}

async function enterFullscreen(): Promise<void> {
  const el = document.documentElement as FullscreenEl;
  if (typeof el.requestFullscreen === "function") {
    await el.requestFullscreen();
    return;
  }
  el.webkitRequestFullscreen?.call(el);
}

async function exitFullscreen(): Promise<void> {
  const doc = document as FullscreenDoc;
  if (typeof document.exitFullscreen === "function") {
    await document.exitFullscreen();
    return;
  }
  doc.webkitExitFullscreen?.call(document);
}
