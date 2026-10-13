import type { Room } from "@colyseus/sdk";
import {
  DEFAULT_SHIRT_COLOR,
  DEFAULT_SKIN_COLOR,
  MESSAGE,
  listFreeShirtColors,
  listFreeSkinColors,
  listPremiumShirtColors,
  listPremiumSkinColors,
  shirtTint,
  skinTint,
} from "@zombs/shared";
import { fieldBind, getStateCallbacks } from "../net/colyseus";
import { listenFields, PLAYER_LOOKS_FIELDS } from "../net/schemaMaps";
import { hideNeedsLogin, refreshAuth, showNeedsLoginNear } from "./auth";
import { closeOtherDockPanels, syncDockButtons } from "./dock";

type LooksPlayer = {
  skinColor?: string;
  shirtColor?: string;
  isAuthenticated?: boolean;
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
    const authenticated = Boolean(player?.isAuthenticated);
    const key = `${player?.skinColor ?? DEFAULT_SKIN_COLOR}|${player?.shirtColor ?? DEFAULT_SHIRT_COLOR}|${authenticated}`;
    if (key === lastKey) {
      return;
    }
    lastKey = key;
    hideNeedsLogin();
    content.replaceChildren();
    content.append(
      looksSection("Face", "skin", listFreeSkinColors(), listPremiumSkinColors(), player?.skinColor, authenticated, skinTint),
      looksSection("Shirt", "shirt", listFreeShirtColors(), listPremiumShirtColors(), player?.shirtColor, authenticated, shirtTint),
    );
  };

  const setOpen = (next: boolean): void => {
    if (next) {
      closeOtherDockPanels("looks");
      refreshAuth(room);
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
    if (!(button instanceof HTMLButtonElement)) {
      return;
    }
    const skin = button.dataset.looksSkin;
    const shirt = button.dataset.looksShirt;
    if (button.classList.contains("locked")) {
      showNeedsLoginNear(button);
    }
    if (skin) {
      room.send(MESSAGE.SET_LOOKS, { skin });
    }
    if (shirt) {
      room.send(MESSAGE.SET_LOOKS, { shirt });
    }
  };

  const player = room.state.players?.get(room.sessionId);
  const bind = fieldBind(getStateCallbacks(room));
  listenFields(bind, player, PLAYER_LOOKS_FIELDS, render);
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
  freeIds: readonly string[],
  premiumIds: readonly string[],
  selected: string | undefined,
  authenticated: boolean,
  tintOf: (id: string) => number,
): HTMLElement {
  const section = document.createElement("section");
  section.className = "looks-section";
  const heading = document.createElement("h3");
  heading.textContent = title;
  const row = document.createElement("div");
  row.className = "looks-swatches";
  const ids = [...freeIds, ...premiumIds];
  const current = selected && ids.includes(selected) ? selected : ids[0] ?? DEFAULT_SKIN_COLOR;
  for (const id of freeIds) {
    row.append(looksSwatch(title, kind, id, current, false, false, tintOf));
  }
  if (premiumIds.length > 0) {
    const premiumLabel = document.createElement("div");
    premiumLabel.className = "looks-premium-label";
    premiumLabel.textContent = authenticated ? "Premium" : "Premium · Log in";
    section.append(heading, row, premiumLabel);
    const premiumRow = document.createElement("div");
    premiumRow.className = "looks-swatches";
    for (const id of premiumIds) {
      premiumRow.append(looksSwatch(title, kind, id, current, true, !authenticated, tintOf));
    }
    section.append(premiumRow);
    return section;
  }
  section.append(heading, row);
  return section;
}

function looksSwatch(
  title: string,
  kind: "skin" | "shirt",
  id: string,
  current: string,
  premium: boolean,
  locked: boolean,
  tintOf: (id: string) => number,
): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "looks-swatch";
  button.dataset[kind === "skin" ? "looksSkin" : "looksShirt"] = id;
  button.setAttribute("aria-label", locked ? `${title} premium (needs log-in)` : `${title} option`);
  button.classList.toggle("selected", id === current);
  button.classList.toggle("premium", premium);
  button.classList.toggle("locked", locked);
  button.style.backgroundColor = cssHex(tintOf(id));
  return button;
}

function cssHex(tint: number): string {
  return `#${tint.toString(16).padStart(6, "0")}`;
}
