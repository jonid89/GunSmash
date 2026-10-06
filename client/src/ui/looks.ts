import type { Room } from "@colyseus/sdk";
import {
  DEFAULT_SHIRT_COLOR,
  DEFAULT_SKIN_COLOR,
  MESSAGE,
  listShirtColors,
  listSkinColors,
  shirtTint,
  skinTint,
} from "@zombs/shared";
import { getStateCallbacks } from "../net/colyseus";
import { closeOtherDockPanels, syncDockButtons } from "./dock";

type LooksPlayer = {
  skinColor?: string;
  shirtColor?: string;
};

export function startLooks(room: Room): () => void {
  const toggle = document.getElementById("looks-toggle");
  const panel = document.getElementById("looks");
  const close = document.getElementById("looks-close");
  const content = document.getElementById("looks-content");
  if (
    !(toggle instanceof HTMLButtonElement) ||
    !(panel instanceof HTMLElement) ||
    !(content instanceof HTMLElement)
  ) {
    return () => {};
  }

  let lastKey = "";

  const render = (): void => {
    const player = room.state.players?.get(room.sessionId) as LooksPlayer | undefined;
    if (!panel.classList.contains("open")) {
      return;
    }
    const key = `${player?.skinColor ?? DEFAULT_SKIN_COLOR}|${player?.shirtColor ?? DEFAULT_SHIRT_COLOR}`;
    if (key === lastKey) {
      return;
    }
    lastKey = key;
    content.replaceChildren();
    content.append(
      looksSection("Skin Color", "skin", listSkinColors(), player?.skinColor, skinTint),
      looksSection("Shirt Color", "shirt", listShirtColors(), player?.shirtColor, shirtTint),
    );
  };

  const setOpen = (next: boolean): void => {
    if (next) {
      closeOtherDockPanels("looks");
    }
    panel.classList.toggle("open", next);
    toggle.setAttribute("aria-expanded", String(next));
    syncDockButtons();
    if (next) {
      lastKey = "";
      render();
    }
  };

  const onToggle = (): void => {
    setOpen(!panel.classList.contains("open"));
  };
  const onClose = (): void => {
    setOpen(false);
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.code === "Escape" && panel.classList.contains("open")) {
      setOpen(false);
    }
  };
  const onPick = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
      return;
    }
    const button = target.closest(".looks-swatch");
    if (!(button instanceof HTMLButtonElement) || button.disabled) {
      return;
    }
    const skin = button.dataset.looksSkin;
    const shirt = button.dataset.looksShirt;
    if (skin) {
      room.send(MESSAGE.SET_LOOKS, { skin });
    }
    if (shirt) {
      room.send(MESSAGE.SET_LOOKS, { shirt });
    }
  };

  const player = room.state.players?.get(room.sessionId);
  const callbacks = getStateCallbacks(room);
  if (player) {
    callbacks(player).onChange(render);
  }
  render();

  toggle.addEventListener("click", onToggle);
  close?.addEventListener("click", onClose);
  content.addEventListener("click", onPick);
  window.addEventListener("keydown", onKey);

  return () => {
    toggle.removeEventListener("click", onToggle);
    close?.addEventListener("click", onClose);
    content.removeEventListener("click", onPick);
    window.removeEventListener("keydown", onKey);
  };
}

function looksSection(
  title: string,
  kind: "skin" | "shirt",
  ids: readonly string[],
  selected: string | undefined,
  tintOf: (id: string) => number,
): HTMLElement {
  const section = document.createElement("section");
  section.className = "looks-section";
  const heading = document.createElement("h3");
  heading.textContent = title;
  const row = document.createElement("div");
  row.className = "looks-swatches";
  const current = selected && ids.includes(selected) ? selected : ids[0] ?? DEFAULT_SKIN_COLOR;
  for (const id of ids) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "looks-swatch";
    button.dataset[kind === "skin" ? "looksSkin" : "looksShirt"] = id;
    button.setAttribute("aria-label", `${title} option`);
    button.classList.toggle("selected", id === current);
    button.style.backgroundColor = cssHex(tintOf(id));
    row.append(button);
  }
  section.append(heading, row);
  return section;
}

function cssHex(tint: number): string {
  return `#${tint.toString(16).padStart(6, "0")}`;
}
