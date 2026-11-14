import type { Room } from "@colyseus/sdk";
import {
  DEFAULT_BODY_ARMOR,
  DEFAULT_HELMET_ARMOR,
  DEFAULT_SHIRT_COLOR,
  DEFAULT_SKIN_COLOR,
  MESSAGE,
  bodyArmorFrame,
  helmetArmorFrame,
  listArmorStyles,
  listFreeShirtColors,
  listFreeSkinColors,
  listPremiumShirtColors,
  listPremiumSkinColors,
  shirtTint,
  skinTint,
  type ArmorStyleId,
} from "@nomadfort/shared";
import { fieldBind, getStateCallbacks } from "../net/colyseus";
import { listenFields, PLAYER_LOOKS_FIELDS } from "../net/schemaMaps";
import { drawAtlasFrame } from "../render/visualRegistry";
import { hideNeedsLogin, refreshAuth } from "./auth";
import { closeOtherDockPanels, syncDockButtons } from "./dock";

type LooksPlayer = {
  skinColor?: string;
  shirtColor?: string;
  bodyArmor?: string;
  helmetArmor?: string;
  armorUnlocked?: boolean;
  isAuthenticated?: boolean;
};

const ARMOR_LABELS: Record<ArmorStyleId, string> = {
  none: "None",
  leather: "Leather",
  basicMetal: "Metal",
};
const TIP_LOGIN = "Needs log in";
const TIP_ARMOR = "Needs unlocking Armor";
const TIP_CLICK_MS = 2200;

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
    const armorUnlocked = Boolean(player?.armorUnlocked);
    const key = `${player?.skinColor ?? DEFAULT_SKIN_COLOR}|${player?.shirtColor ?? DEFAULT_SHIRT_COLOR}|${player?.bodyArmor ?? DEFAULT_BODY_ARMOR}|${player?.helmetArmor ?? DEFAULT_HELMET_ARMOR}|${authenticated}|${armorUnlocked}`;
    if (key === lastKey) {
      return;
    }
    lastKey = key;
    hideNeedsLogin();
    hideLooksTip();
    content.replaceChildren();
    content.append(
      looksSection("Face", "skin", listFreeSkinColors(), listPremiumSkinColors(), player?.skinColor, authenticated, skinTint),
      looksSection("Shirt", "shirt", listFreeShirtColors(), listPremiumShirtColors(), player?.shirtColor, authenticated, shirtTint),
      armorSection("Helmet", "helmet", player?.helmetArmor, armorUnlocked, authenticated),
      armorSection("Body", "body", player?.bodyArmor, armorUnlocked, authenticated),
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
    if (!next) {
      hideLooksTip();
    }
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
    const helmet = button.dataset.looksHelmet;
    const body = button.dataset.looksBody;
    if (button.classList.contains("locked")) {
      showLooksTip(button, true);
      return;
    }
    if (skin) {
      room.send(MESSAGE.SET_LOOKS, { skin });
    }
    if (shirt) {
      room.send(MESSAGE.SET_LOOKS, { shirt });
    }
    if (helmet) {
      room.send(MESSAGE.SET_LOOKS, { helmet });
    }
    if (body) {
      room.send(MESSAGE.SET_LOOKS, { body });
    }
  };

  const player = room.state.players?.get(room.sessionId);
  const bind = fieldBind(getStateCallbacks(room));
  listenFields(bind, player, PLAYER_LOOKS_FIELDS, render);
  render();

  toggle.addEventListener("click", onToggle);
  close?.addEventListener("click", onClose);
  content.addEventListener("click", onPick);
  content.addEventListener("pointerover", onTipOver);
  content.addEventListener("pointerout", onTipOut);
  window.addEventListener("keydown", onKey);

  return () => {
    toggle.removeEventListener("click", onToggle);
    close?.addEventListener("click", onClose);
    content.removeEventListener("click", onPick);
    content.removeEventListener("pointerover", onTipOver);
    content.removeEventListener("pointerout", onTipOut);
    window.removeEventListener("keydown", onKey);
    hideLooksTip();
  };
}

function onTipOver(event: Event): void {
  const button = swatchFrom(event.target);
  if (button?.classList.contains("locked")) {
    showLooksTip(button, false);
  }
}

function onTipOut(event: Event): void {
  const button = swatchFrom(event.target);
  const next = event instanceof PointerEvent ? event.relatedTarget : null;
  if (button && next instanceof Node && button.contains(next)) {
    return;
  }
  hideLooksTip(false);
}

function swatchFrom(target: EventTarget | null): HTMLButtonElement | undefined {
  if (!(target instanceof HTMLElement)) {
    return undefined;
  }
  const button = target.closest(".looks-swatch");
  return button instanceof HTMLButtonElement ? button : undefined;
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
  if (locked) {
    button.dataset.lock = "login";
    button.dataset.tip = TIP_LOGIN;
  }
  button.style.backgroundColor = cssHex(tintOf(id));
  return button;
}

function armorSection(
  title: string,
  kind: "helmet" | "body",
  selected: string | undefined,
  armorUnlocked: boolean,
  authenticated: boolean,
): HTMLElement {
  const section = document.createElement("section");
  section.className = "looks-section";
  const heading = document.createElement("h3");
  heading.textContent = title;
  const row = document.createElement("div");
  row.className = "looks-swatches";
  const current = selected && listArmorStyles().includes(selected as ArmorStyleId) ? selected : DEFAULT_BODY_ARMOR;
  for (const id of listArmorStyles()) {
    row.append(armorSwatch(title, kind, id, current, armorUnlocked, authenticated));
  }
  section.append(heading, row);
  return section;
}

function armorSwatch(
  title: string,
  kind: "helmet" | "body",
  id: ArmorStyleId,
  current: string,
  armorUnlocked: boolean,
  authenticated: boolean,
): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "looks-swatch looks-armor-swatch";
  button.dataset[kind === "helmet" ? "looksHelmet" : "looksBody"] = id;
  const needsArmor = id !== "none" && !armorUnlocked;
  const needsLogin = id === "basicMetal" && !authenticated;
  const locked = needsArmor || needsLogin;
  button.setAttribute(
    "aria-label",
    needsArmor
      ? `${title} ${ARMOR_LABELS[id]} (needs unlocking Armor)`
      : needsLogin
        ? `${title} ${ARMOR_LABELS[id]} (needs log-in)`
        : `${title} ${ARMOR_LABELS[id]}`,
  );
  if (needsArmor) {
    button.dataset.lock = "armor";
    button.dataset.tip = TIP_ARMOR;
  } else if (needsLogin) {
    button.dataset.lock = "login";
    button.dataset.tip = TIP_LOGIN;
  }
  button.classList.toggle("selected", id === current && !locked);
  button.classList.toggle("premium", id === "basicMetal");
  button.classList.toggle("locked", locked);
  const frame = kind === "helmet" ? helmetArmorFrame(id) : bodyArmorFrame(id);
  if (frame) {
    const look = document.createElement("canvas");
    look.width = 36;
    look.height = 36;
    look.setAttribute("aria-hidden", "true");
    drawAtlasFrame(look, frame, 36);
    button.append(look);
  } else {
    button.classList.add("looks-armor-none");
  }
  return button;
}

function cssHex(tint: number): string {
  return `#${tint.toString(16).padStart(6, "0")}`;
}

let looksTipHold = false;
let looksTipTimer = 0;

function showLooksTip(anchor: HTMLElement, hold: boolean): void {
  const tip = document.getElementById("looks-tip");
  const text = anchor.dataset.tip;
  if (!(tip instanceof HTMLElement) || !text) {
    return;
  }
  tip.textContent = text;
  tip.hidden = false;
  const rect = anchor.getBoundingClientRect();
  tip.style.left = `${rect.left + rect.width / 2}px`;
  tip.style.top = `${rect.bottom + 6}px`;
  window.clearTimeout(looksTipTimer);
  if (hold) {
    looksTipHold = true;
    looksTipTimer = window.setTimeout(() => {
      looksTipHold = false;
      tip.hidden = true;
    }, TIP_CLICK_MS);
    return;
  }
  looksTipHold = false;
}

function hideLooksTip(force = true): void {
  if (!force && looksTipHold) {
    return;
  }
  const tip = document.getElementById("looks-tip");
  if (!(tip instanceof HTMLElement)) {
    return;
  }
  looksTipHold = false;
  window.clearTimeout(looksTipTimer);
  tip.hidden = true;
}
