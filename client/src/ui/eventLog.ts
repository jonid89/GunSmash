const MAX_ENTRIES = 200;

export function addLog(message: string): void {
  appendLog(message, false);
}

export function addErrorLog(message: string): void {
  appendLog(`error, ${message}`, true);
  openLogs();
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
  const onWindowError = (event: ErrorEvent): void => {
    addErrorLog(formatCaught(event.error ?? event.message));
  };
  const onRejection = (event: PromiseRejectionEvent): void => {
    addErrorLog(formatCaught(event.reason));
  };

  toggle.addEventListener("click", onToggle);
  close?.addEventListener("click", onClose);
  window.addEventListener("keydown", onKey);
  window.addEventListener("error", onWindowError);
  window.addEventListener("unhandledrejection", onRejection);
  return () => {
    toggle.removeEventListener("click", onToggle);
    close?.removeEventListener("click", onClose);
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("error", onWindowError);
    window.removeEventListener("unhandledrejection", onRejection);
  };
}

function appendLog(message: string, isError: boolean): void {
  const list = document.getElementById("logs-list");
  if (!list) {
    return;
  }
  const row = document.createElement("div");
  row.className = isError ? "logs-entry logs-error" : "logs-entry";
  row.textContent = `[${formatTime()}] ${message}`;
  const panel = document.getElementById("logs-panel");
  const stickToBottom = panel
    ? panel.scrollHeight - panel.scrollTop - panel.clientHeight <= 16
    : true;
  list.appendChild(row);
  while (list.childElementCount > MAX_ENTRIES) {
    list.firstElementChild?.remove();
  }
  if (panel && stickToBottom) {
    panel.scrollTop = panel.scrollHeight;
  }
}

function openLogs(): void {
  const panel = document.getElementById("logs");
  const toggle = document.getElementById("logs-toggle");
  panel?.classList.add("open");
  toggle?.classList.add("open");
  toggle?.setAttribute("aria-expanded", "true");
}

function formatCaught(reason: unknown): string {
  if (reason instanceof Error) {
    return reason.stack ?? `${reason.name}: ${reason.message}`;
  }
  if (typeof reason === "string" && reason.trim()) {
    return reason;
  }
  try {
    return JSON.stringify(reason);
  } catch {
    return String(reason);
  }
}

function formatTime(): string {
  return new Date().toLocaleTimeString(undefined, { hour12: false });
}
