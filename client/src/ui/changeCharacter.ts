import { DEFAULT_MECH, MESSAGE, sanitizeMechId, type MechId } from "@gunsmash/shared";
import type { Room } from "@colyseus/sdk";

const MECH_STORAGE_KEY = "playerMech";

export function startChangeCharacter(room: Room): () => void {
  const openButton = document.getElementById("change-character");
  const menu = document.getElementById("character-menu");
  const closeButton = document.getElementById("character-menu-close");
  if (
    !(openButton instanceof HTMLButtonElement) ||
    !(menu instanceof HTMLElement) ||
    !(closeButton instanceof HTMLButtonElement)
  ) {
    return () => {};
  }

  const buttons = [...document.querySelectorAll<HTMLButtonElement>("#character-picker .mech-pick")];
  let selected = currentMech(room);

  const paint = (): void => {
    for (const button of buttons) {
      const id = sanitizeMechId(button.dataset.mech);
      const active = id === selected;
      button.setAttribute("aria-pressed", active ? "true" : "false");
      button.setAttribute("role", "radio");
      button.setAttribute("aria-checked", active ? "true" : "false");
    }
  };

  const setOpen = (open: boolean): void => {
    menu.hidden = !open;
    if (open) {
      selected = currentMech(room);
      paint();
    }
  };

  const onOpen = (): void => {
    setOpen(true);
  };
  const onClose = (): void => {
    setOpen(false);
  };
  const onPick = (event: Event): void => {
    const target = event.currentTarget;
    if (!(target instanceof HTMLButtonElement)) {
      return;
    }
    selected = sanitizeMechId(target.dataset.mech);
    paint();
    try {
      window.localStorage.setItem(MECH_STORAGE_KEY, selected);
    } catch {
      /* ignore quota / private mode */
    }
    room.send(MESSAGE.SET_MECH, { mech: selected });
    setOpen(false);
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.key === "Escape" && !menu.hidden) {
      setOpen(false);
    }
  };
  const onBackdrop = (event: Event): void => {
    if (event.target === menu) {
      setOpen(false);
    }
  };

  paint();
  openButton.addEventListener("click", onOpen);
  closeButton.addEventListener("click", onClose);
  menu.addEventListener("click", onBackdrop);
  window.addEventListener("keydown", onKey);
  for (const button of buttons) {
    button.addEventListener("click", onPick);
  }

  return () => {
    openButton.removeEventListener("click", onOpen);
    closeButton.removeEventListener("click", onClose);
    menu.removeEventListener("click", onBackdrop);
    window.removeEventListener("keydown", onKey);
    for (const button of buttons) {
      button.removeEventListener("click", onPick);
    }
  };
}

function currentMech(room: Room): MechId {
  const player = room.state.players.get(room.sessionId) as { mech?: string } | undefined;
  if (player?.mech) {
    return sanitizeMechId(player.mech);
  }
  try {
    return sanitizeMechId(window.localStorage.getItem(MECH_STORAGE_KEY) ?? DEFAULT_MECH);
  } catch {
    return DEFAULT_MECH;
  }
}
