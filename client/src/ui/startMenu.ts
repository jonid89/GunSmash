import { DEFAULT_MECH, GAME_CONFIG, sanitizeMechId, type MechId } from "@gunsmash/shared";
import { consumeKickedNotice, hasMultipleRegions, hasReconnection, inviteFromUrl, wakeGameServer } from "../net/colyseus";
import { addErrorLog, addLog } from "./eventLog";

const STORAGE_KEY = "playerName";
const MECH_STORAGE_KEY = "playerMech";
const PLAY_LABEL = "Play";
const WAKING_LABEL = "Waking Server... (This may take a minute)";
const CONNECTING_LABEL = "Connecting...";

export type PlayMode = "party" | "public";
export type ServerStatus = "waking" | "ready";

export function startMenu(
  onPlay: (name: string, mode: PlayMode, mech: MechId) => Promise<void>,
  onResume?: () => Promise<void>,
): void {
  const overlay = document.getElementById("start-menu");
  const form = document.getElementById("start-menu-form");
  const input = document.getElementById("player-name");
  const error = document.getElementById("start-menu-error");
  const button = document.getElementById("play-button");
  const publicButton = document.getElementById("play-public-button");
  const partyNote = document.getElementById("party-note");
  if (
    !(overlay instanceof HTMLElement) ||
    !(form instanceof HTMLFormElement) ||
    !(input instanceof HTMLInputElement) ||
    !(button instanceof HTMLButtonElement)
  ) {
    return;
  }

  let serverStatus: ServerStatus = "waking";
  let errorMessage = "";
  let joining = false;
  let selectedMech: MechId = readSavedMech();
  const mechButtons = [...document.querySelectorAll<HTMLButtonElement>("#mech-picker .mech-pick")];

  const render = (): void => {
    const waking = serverStatus === "waking";
    button.disabled = waking || joining;
    button.textContent = waking
      ? hasMultipleRegions()
        ? CONNECTING_LABEL
        : WAKING_LABEL
      : PLAY_LABEL;
    if (publicButton instanceof HTMLButtonElement) {
      publicButton.disabled = waking || joining;
    }
    if (error instanceof HTMLElement) {
      const text = errorMessage.trim();
      error.hidden = !text;
      error.textContent = text;
    }
  };

  const setError = (message: string): void => {
    errorMessage = message;
    render();
  };

  paintMechPicker(mechButtons, selectedMech);
  for (const button of mechButtons) {
    button.addEventListener("click", () => {
      selectedMech = sanitizeMechId(button.dataset.mech);
      paintMechPicker(mechButtons, selectedMech);
      try {
        window.localStorage.setItem(MECH_STORAGE_KEY, selectedMech);
      } catch {
        /* ignore quota / private mode */
      }
    });
  }

  input.maxLength = GAME_CONFIG.PLAYER.NAME_MAX_LENGTH;
  input.placeholder = GAME_CONFIG.PLAYER.DEFAULT_NAME;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved !== null) {
      input.value = saved.slice(0, GAME_CONFIG.PLAYER.NAME_MAX_LENGTH);
    }
  } catch {
    /* ignore quota / private mode */
  }

  const invite = inviteFromUrl();
  const showParty = Boolean(invite);
  if (partyNote) {
    partyNote.hidden = !showParty;
    partyNote.textContent = invite?.partyId ? "Joining a friend's party" : "Joining a friend's room";
  }
  if (publicButton instanceof HTMLButtonElement) {
    publicButton.hidden = !showParty;
  }
  setStartMenuReconnecting(false);
  bindImpressumModal();
  if (consumeKickedNotice()) {
    setError("You were kicked from the game.");
  }
  render();
  input.focus();

  const submit = (mode: PlayMode): void => {
    if (button.disabled) {
      return;
    }
    const typed = input.value;
    try {
      window.localStorage.setItem(STORAGE_KEY, typed.slice(0, GAME_CONFIG.PLAYER.NAME_MAX_LENGTH));
    } catch {
      /* ignore quota / private mode */
    }
    joining = true;
    errorMessage = "";
    render();
    void onPlay(typed, mode, selectedMech)
      .then(() => {
        const modal = document.getElementById("impressum-modal");
        if (modal) {
          modal.hidden = true;
        }
        overlay.hidden = true;
        document.body.classList.add("in-session");
      })
      .catch((failed: unknown) => {
        joining = false;
        const message = failed instanceof Error ? failed.message : "Could not join a room";
        addErrorLog(`play, ${message}`);
        setError(message);
      });
  };

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    submit(inviteFromUrl() ? "party" : "public");
  });
  publicButton?.addEventListener("click", () => {
    submit("public");
  });

  void wakeGameServer()
    .then(() => {
      serverStatus = "ready";
      render();
      if (!onResume || !hasReconnection() || inviteFromUrl()) {
        return;
      }
      setStartMenuReconnecting(true);
      return onResume();
    })
    .catch((failed: unknown) => {
      serverStatus = "ready";
      const message = failed instanceof Error ? failed.message : "Could not reach the game server.";
      addErrorLog(`server, wake fail, ${message}`);
      addLog("server, wake timeout, play still available");
      setError(message);
    });
}

function readSavedMech(): MechId {
  try {
    return sanitizeMechId(window.localStorage.getItem(MECH_STORAGE_KEY) ?? DEFAULT_MECH);
  } catch {
    return DEFAULT_MECH;
  }
}

function paintMechPicker(buttons: HTMLButtonElement[], selected: MechId): void {
  for (const button of buttons) {
    const id = sanitizeMechId(button.dataset.mech);
    const active = id === selected;
    button.setAttribute("aria-pressed", active ? "true" : "false");
    button.setAttribute("role", "radio");
    button.setAttribute("aria-checked", active ? "true" : "false");
  }
}

function bindImpressumModal(): void {
  const modal = document.getElementById("impressum-modal");
  const dialog = document.getElementById("impressum-dialog");
  const openButton = document.getElementById("impressum-open");
  const closeButton = document.getElementById("impressum-close");
  if (
    !(modal instanceof HTMLElement) ||
    !(dialog instanceof HTMLElement) ||
    !(openButton instanceof HTMLButtonElement) ||
    !(closeButton instanceof HTMLButtonElement)
  ) {
    return;
  }

  const setOpen = (open: boolean): void => {
    modal.hidden = !open;
    if (open) {
      closeButton.focus();
    } else {
      openButton.focus();
    }
  };

  openButton.addEventListener("click", () => {
    setOpen(true);
  });
  closeButton.addEventListener("click", () => {
    setOpen(false);
  });
  modal.addEventListener("click", () => {
    setOpen(false);
  });
  dialog.addEventListener("click", (event) => {
    event.stopPropagation();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !modal.hidden) {
      setOpen(false);
    }
  });
}

export function hideStartMenu(): void {
  const overlay = document.getElementById("start-menu");
  const modal = document.getElementById("impressum-modal");
  if (overlay) {
    overlay.hidden = true;
  }
  if (modal) {
    modal.hidden = true;
  }
  document.body.classList.add("in-session");
}

export function showStartMenuError(message: string): void {
  const error = document.getElementById("start-menu-error");
  if (!(error instanceof HTMLElement)) {
    return;
  }
  error.hidden = false;
  error.textContent = message;
}

export function setStartMenuReconnecting(active: boolean): void {
  const form = document.getElementById("start-menu-form");
  const status = document.getElementById("start-menu-status");
  if (form) {
    form.hidden = active;
  }
  if (status) {
    status.hidden = !active;
  }
}
