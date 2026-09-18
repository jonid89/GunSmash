const MAX_ENTRIES = 200;

export function addLog(message: string): void {
  const list = document.getElementById("logs-list");
  if (!list) {
    return;
  }
  const row = document.createElement("div");
  row.className = "logs-entry";
  row.textContent = `[${formatTime()}] ${message}`;
  list.appendChild(row);
  while (list.childElementCount > MAX_ENTRIES) {
    list.firstElementChild?.remove();
  }
  const panel = document.getElementById("logs-panel");
  if (panel) {
    panel.scrollTop = panel.scrollHeight;
  }
}

export function startEventLog(): () => void {
  const toggle = document.getElementById("logs-toggle");
  const panel = document.getElementById("logs");
  const close = document.getElementById("logs-close");
  if (!(toggle instanceof HTMLButtonElement) || !(panel instanceof HTMLElement)) {
    return () => {};
  }

  const setOpen = (next: boolean): void => {
    panel.classList.toggle("open", next);
    toggle.classList.toggle("open", next);
    toggle.setAttribute("aria-expanded", String(next));
  };

  const onToggle = (): void => {
    setOpen(!panel.classList.contains("open"));
  };
  const onClose = (): void => {
    setOpen(false);
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.code !== "Escape" || !panel.classList.contains("open")) {
      return;
    }
    if (document.getElementById("shop")?.classList.contains("open")) {
      return;
    }
    if (document.getElementById("library")?.classList.contains("open")) {
      return;
    }
    setOpen(false);
  };

  toggle.addEventListener("click", onToggle);
  close?.addEventListener("click", onClose);
  window.addEventListener("keydown", onKey);
  return () => {
    toggle.removeEventListener("click", onToggle);
    close?.removeEventListener("click", onClose);
    window.removeEventListener("keydown", onKey);
  };
}

function formatTime(): string {
  return new Date().toLocaleTimeString(undefined, { hour12: false });
}
