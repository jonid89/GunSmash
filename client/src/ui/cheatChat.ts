import { MESSAGE } from "@zombs/shared";
import type { Room } from "@colyseus/sdk";

export function startCheatChat(room: Room): () => void {
  const input = document.getElementById("cheat");
  if (!(input instanceof HTMLInputElement)) {
    return () => {};
  }

  const open = (): void => {
    input.classList.add("visible");
    input.value = "";
    input.focus();
  };

  const close = (): void => {
    input.classList.remove("visible");
    input.blur();
    input.value = "";
  };

  const onWindowKeyDown = (event: KeyboardEvent): void => {
    if (event.code !== "Enter" && event.code !== "NumpadEnter") {
      return;
    }
    if (isTypingInField(event.target)) {
      return;
    }
    event.preventDefault();
    open();
  };

  const onInputKeyDown = (event: KeyboardEvent): void => {
    if (event.code === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.code !== "Enter" && event.code !== "NumpadEnter") {
      return;
    }
    event.preventDefault();
    const text = input.value.trim();
    close();
    if (text.startsWith("/")) {
      room.send(MESSAGE.CHEAT, { command: text });
    }
  };

  window.addEventListener("keydown", onWindowKeyDown);
  input.addEventListener("keydown", onInputKeyDown);

  return () => {
    window.removeEventListener("keydown", onWindowKeyDown);
    input.removeEventListener("keydown", onInputKeyDown);
    close();
  };
}

export function isCheatChatOpen(): boolean {
  const input = document.getElementById("cheat");
  return input instanceof HTMLInputElement && input.classList.contains("visible");
}

function isTypingInField(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}
