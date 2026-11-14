import type { Room } from "@colyseus/sdk";
import { EMOJI_CHAT, GAME_CONFIG, MESSAGE, type ChatEvent, type ChatScope } from "@nomadfort/shared";
import { localPartyId } from "../net/party";

let chatScope: ChatScope = "party";

export function startChat(room: Room): () => void {
  const toggle = document.getElementById("chat-toggle");
  const panel = document.getElementById("chat-panel");
  const log = document.getElementById("chat-log");
  const form = document.getElementById("chat-form");
  const input = document.getElementById("chat-input");
  const menu = document.getElementById("emoji-menu");
  const tabs = document.getElementById("chat-tabs");
  const close = document.getElementById("chat-close");
  if (
    !(toggle instanceof HTMLButtonElement) ||
    !(panel instanceof HTMLElement) ||
    !(log instanceof HTMLElement) ||
    !(form instanceof HTMLFormElement) ||
    !(input instanceof HTMLInputElement) ||
    !(menu instanceof HTMLElement) ||
    !(tabs instanceof HTMLElement)
  ) {
    return () => {};
  }

  input.maxLength = GAME_CONFIG.CHAT.maxLength;
  menu.replaceChildren();
  for (const emoji of EMOJI_CHAT) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "emoji-pick";
    button.textContent = emoji;
    button.dataset.emoji = emoji;
    menu.appendChild(button);
  }

  const lines: ChatEvent[] = [];

  const partySize = (): number => {
    const partyId = localPartyId(room);
    if (!partyId) {
      return 0;
    }
    let count = 0;
    room.state.players?.forEach((member: { partyId?: string; id?: string }) => {
      if ((member.partyId || member.id) === partyId) {
        count += 1;
      }
    });
    return count;
  };

  const setScope = (next: ChatScope): void => {
    chatScope = next;
    for (const button of tabs.querySelectorAll("button")) {
      button.classList.toggle("selected", button.dataset.chatScope === next);
    }
    paintLog();
  };

  const paintLog = (): void => {
    log.replaceChildren();
    for (const line of lines) {
      if (line.scope !== chatScope) {
        continue;
      }
      const row = document.createElement("div");
      row.className = "chat-line";
      if (line.sessionId === room.sessionId) {
        row.classList.add("chat-line-self");
      }
      const name = document.createElement("span");
      name.className = "chat-name";
      name.textContent = line.name;
      const text = document.createElement("span");
      text.className = "chat-text";
      text.textContent = line.text;
      row.append(name, text);
      log.append(row);
    }
    log.scrollTop = log.scrollHeight;
  };

  const setOpen = (next: boolean): void => {
    panel.hidden = !next;
    toggle.setAttribute("aria-expanded", String(next));
    if (next) {
      if (partySize() < 2) {
        setScope("room");
      }
      input.focus();
      log.scrollTop = log.scrollHeight;
    } else {
      input.blur();
    }
  };

  const sendText = (): void => {
    const text = input.value;
    input.value = "";
    if (!text.trim()) {
      return;
    }
    let scope = chatScope;
    if (scope === "party" && partySize() < 2) {
      scope = "room";
      setScope("room");
    }
    room.send(MESSAGE.CHAT, { text, scope });
  };

  const onToggle = (event: Event): void => {
    event.stopPropagation();
    toggle.classList.remove("dock-notify");
    setOpen(panel.hasAttribute("hidden"));
  };
  const onSubmit = (event: Event): void => {
    event.preventDefault();
    sendText();
  };
  const onPick = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
      return;
    }
    const button = target.closest(".emoji-pick");
    if (!(button instanceof HTMLButtonElement) || !button.dataset.emoji) {
      return;
    }
    room.send(MESSAGE.EMOJI, { emoji: button.dataset.emoji });
  };
  const onTab = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof HTMLButtonElement)) {
      return;
    }
    const next = target.dataset.chatScope;
    if (next === "room" || next === "party") {
      setScope(next);
    }
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.code === "Escape" && !panel.hidden) {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (event.code !== "Enter") {
      return;
    }
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
      return;
    }
    event.preventDefault();
    setOpen(true);
  };
  const onDoc = (event: PointerEvent): void => {
    if (panel.hidden) {
      return;
    }
    if (event.target instanceof Node && (panel.contains(event.target) || toggle.contains(event.target))) {
      return;
    }
    setOpen(false);
  };

  room.onMessage(MESSAGE.CHAT, (payload: ChatEvent) => {
    if (!payload?.text || (payload.scope !== "room" && payload.scope !== "party")) {
      return;
    }
    lines.push({
      sessionId: payload.sessionId ?? "",
      name: payload.name?.trim() || GAME_CONFIG.PLAYER.DEFAULT_NAME,
      text: payload.text,
      scope: payload.scope,
    });
    if (lines.length > GAME_CONFIG.CHAT.logSize) {
      lines.splice(0, lines.length - GAME_CONFIG.CHAT.logSize);
    }
    paintLog();
    if (payload.sessionId !== room.sessionId && panel.hidden) {
      toggle.classList.add("dock-notify");
    }
  });

  const onClose = (event: Event): void => {
    event.stopPropagation();
    setOpen(false);
  };

  toggle.addEventListener("click", onToggle);
  close?.addEventListener("click", onClose);
  form.addEventListener("submit", onSubmit);
  menu.addEventListener("click", onPick);
  tabs.addEventListener("click", onTab);
  window.addEventListener("keydown", onKey);
  window.addEventListener("pointerdown", onDoc, true);
  setScope(partySize() >= 2 ? "party" : "room");

  return () => {
    toggle.removeEventListener("click", onToggle);
    close?.removeEventListener("click", onClose);
    form.removeEventListener("submit", onSubmit);
    menu.removeEventListener("click", onPick);
    tabs.removeEventListener("click", onTab);
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("pointerdown", onDoc, true);
  };
}
