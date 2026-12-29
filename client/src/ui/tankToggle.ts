import { MESSAGE } from "@gunsmash/shared";
import type { Room } from "@colyseus/sdk";
import { fieldBind, getStateCallbacks } from "../net/colyseus";
import { listenFields } from "../net/schemaMaps";

export function startTankToggle(room: Room): () => void {
  const button = document.getElementById("tanks-toggle");
  if (!(button instanceof HTMLButtonElement)) {
    return () => {};
  }

  const paint = (): void => {
    const enabled = room.state.tanksEnabled !== false;
    button.classList.toggle("off", !enabled);
    button.setAttribute("aria-pressed", enabled ? "true" : "false");
    button.setAttribute("aria-label", enabled ? "Tanks on" : "Tanks off");
  };

  const onClick = (): void => {
    room.send(MESSAGE.TOGGLE_TANKS);
  };

  paint();
  button.addEventListener("click", onClick);
  const callbacks = getStateCallbacks(room);
  listenFields(fieldBind(callbacks), room.state, ["tanksEnabled"], paint);

  return () => {
    button.removeEventListener("click", onClick);
  };
}
