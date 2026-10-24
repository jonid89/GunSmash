import type { Room } from "@colyseus/sdk";
import { inviteLinkForRoom } from "../net/colyseus";
import type { PlayerLike } from "../net/schemaMaps";
import { addErrorLog, addLog } from "./eventLog";

export function startInviteButton(room: Room): void {
  const button = document.getElementById("invite-copy");
  if (!(button instanceof HTMLButtonElement)) {
    return;
  }

  const label = document.getElementById("invite-copy-label");
  const idle = "Copy Invite Link";
  let reset: number | undefined;
  const setLabel = (text: string): void => {
    if (label) {
      label.textContent = text;
    }
  };
  button.addEventListener("click", () => {
    const local = room.state.players?.get(room.sessionId) as PlayerLike | undefined;
    const partyId = local?.partyId?.trim() ?? "";
    if (!partyId) {
      addErrorLog(`invite, copy failed, room: ${room.roomId}, party: none`);
      return;
    }
    const link = inviteLinkForRoom(room.roomId, partyId);
    void copyText(link).then((ok) => {
      if (ok) {
        addLog(`invite, copied, room: ${room.roomId}, party: ${partyId}`);
      } else {
        addErrorLog(`invite, copy failed, room: ${room.roomId}, party: ${partyId}`);
      }
      setLabel(ok ? "Copied!" : "Copy failed");
      if (reset !== undefined) {
        window.clearTimeout(reset);
      }
      reset = window.setTimeout(() => {
        setLabel(idle);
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
