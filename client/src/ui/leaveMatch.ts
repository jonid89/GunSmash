import type { Room } from "@colyseus/sdk";
import { leaveCurrentMatch } from "../net/colyseus";

export function startLeaveMatch(room: Room): void {
  const button = document.getElementById("leave-match");
  if (!(button instanceof HTMLButtonElement)) {
    return;
  }
  button.addEventListener("click", () => {
    leaveCurrentMatch(room);
  });
}
