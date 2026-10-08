import type { Room } from "@colyseus/sdk";
import { EMOJI_CHAT, MESSAGE } from "@zombs/shared";

export function startEmojiChat(room: Room): () => void {
  const toggle = document.getElementById("chat-toggle");
  const menu = document.getElementById("emoji-menu");
  if (!(toggle instanceof HTMLButtonElement) || !(menu instanceof HTMLElement)) {
    return () => {};
  }

  menu.replaceChildren();
  for (const emoji of EMOJI_CHAT) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "emoji-pick";
    button.textContent = emoji;
    button.dataset.emoji = emoji;
    menu.appendChild(button);
  }

  const setOpen = (next: boolean): void => {
    menu.hidden = !next;
    toggle.setAttribute("aria-expanded", String(next));
  };

  const onToggle = (event: Event): void => {
    event.stopPropagation();
    setOpen(menu.hasAttribute("hidden"));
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
    setOpen(false);
  };
  const onDoc = (event: PointerEvent): void => {
    if (menu.hidden) {
      return;
    }
    if (event.target instanceof Node && (menu.contains(event.target) || toggle.contains(event.target))) {
      return;
    }
    setOpen(false);
  };

  toggle.addEventListener("click", onToggle);
  menu.addEventListener("click", onPick);
  window.addEventListener("pointerdown", onDoc, true);

  return () => {
    toggle.removeEventListener("click", onToggle);
    menu.removeEventListener("click", onPick);
    window.removeEventListener("pointerdown", onDoc, true);
  };
}
