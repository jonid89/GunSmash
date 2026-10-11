import { GAME_CONFIG } from "@zombs/shared";
import { inviteFromUrl } from "../net/colyseus";
import { addErrorLog } from "./eventLog";

const STORAGE_KEY = "playerName";

export type PlayMode = "party" | "public";

export function startMenu(onPlay: (name: string, mode: PlayMode) => Promise<void>): void {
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
  input.focus();

  const submit = (mode: PlayMode): void => {
    if (button.disabled) {
      return;
    }
    const typed = input.value;
    try {
      window.localStorage.setItem(STORAGE_KEY, typed.slice(0, GAME_CONFIG.PLAYER.NAME_MAX_LENGTH));
    } catch {
      /* ignore */
    }
    button.disabled = true;
    if (publicButton instanceof HTMLButtonElement) {
      publicButton.disabled = true;
    }
    if (error) {
      error.hidden = true;
      error.textContent = "";
    }
    void onPlay(typed, mode)
      .then(() => {
        overlay.hidden = true;
        document.body.classList.add("in-session");
      })
      .catch((failed: unknown) => {
        button.disabled = false;
        if (publicButton instanceof HTMLButtonElement) {
          publicButton.disabled = false;
          publicButton.hidden = false;
        }
        const message = failed instanceof Error ? failed.message : "Could not join a room";
        addErrorLog(`play, ${message}`);
        if (error) {
          error.hidden = false;
          error.textContent = message;
        }
      });
  };

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    submit(inviteFromUrl() ? "party" : "public");
  });
  publicButton?.addEventListener("click", () => {
    submit("public");
  });
}

export function hideStartMenu(): void {
  const overlay = document.getElementById("start-menu");
  if (overlay) {
    overlay.hidden = true;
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
