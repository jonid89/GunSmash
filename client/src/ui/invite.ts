import type { Room } from "@colyseus/sdk";
import { inviteLinkForRoom } from "../net/colyseus";
import { addErrorLog, addLog } from "./eventLog";

export function startInviteButton(room: Room): void {
  const button = document.getElementById("invite-copy");
  if (!(button instanceof HTMLButtonElement)) {
    return;
  }

  const idle = "Copy Invite Link";
  let reset: number | undefined;
  button.addEventListener("click", () => {
    const link = inviteLinkForRoom(room.roomId);
    void copyText(link).then((ok) => {
      if (ok) {
        addLog(`invite, copied, room: ${room.roomId}`);
      } else {
        addErrorLog(`invite, copy failed, room: ${room.roomId}`);
      }
      button.textContent = ok ? "Copied!" : "Copy failed";
      if (reset !== undefined) {
        window.clearTimeout(reset);
      }
      reset = window.setTimeout(() => {
        button.textContent = idle;
      }, 1600);
    });
  });
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.top = "0";
  field.style.left = "0";
  field.style.opacity = "0";
  document.body.appendChild(field);
  field.focus();
  field.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  field.remove();
  return ok;
}
