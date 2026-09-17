import { MESSAGE } from "@zombs/shared";
import type { Room } from "@colyseus/sdk";

export function startCheatPanel(room: Room): () => void {
  const panel = document.getElementById("cheats");
  if (!panel) {
    return () => {};
  }

  const onClick = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof HTMLButtonElement)) {
      return;
    }
    if (target.id === "set-wave") {
      const input = document.getElementById("wave-input");
      const value = input instanceof HTMLInputElement ? input.value.trim() : "";
      room.send(MESSAGE.CHEAT, {
        command: "/setwave",
        value,
        args: value ? [value] : [],
      });
      return;
    }
    if (target.id === "add-kills") {
      const input = document.getElementById("kills-input");
      const value = input instanceof HTMLInputElement ? input.value.trim() : "";
      room.send(MESSAGE.CHEAT, {
        command: "/addkills",
        value,
        args: value ? [value] : [],
      });
      return;
    }
    const command = target.dataset.cheat;
    if (!command) {
      return;
    }
    room.send(MESSAGE.CHEAT, { command });
  };

  panel.addEventListener("click", onClick);
  return () => {
    panel.removeEventListener("click", onClick);
  };
}
