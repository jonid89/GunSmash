import { GAME_CONFIG } from "@zombs/shared";

const STORAGE_KEY = "playerName";

export function startMenu(onPlay: (name: string) => Promise<void>): void {
  const overlay = document.getElementById("start-menu");
  const form = document.getElementById("start-menu-form");
  const input = document.getElementById("player-name");
  const error = document.getElementById("start-menu-error");
  const button = document.getElementById("play-button");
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
  input.focus();

  form.addEventListener("submit", (event) => {
    event.preventDefault();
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
    if (error) {
      error.hidden = true;
      error.textContent = "";
    }
    void onPlay(typed)
      .then(() => {
        overlay.hidden = true;
        document.body.classList.add("in-session");
      })
      .catch((failed: unknown) => {
        button.disabled = false;
        const message = failed instanceof Error ? failed.message : "Could not join a room";
        if (error) {
          error.hidden = false;
          error.textContent = message;
        }
      });
  });
}
