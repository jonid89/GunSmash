import { MESSAGE } from "@zombs/shared";
import type { Room } from "@colyseus/sdk";
import { toggleCollisionDebug } from "../render/collisionDebug";
import { addLog } from "./eventLog";

function localIsAdmin(room: Room): boolean {
  const player = room.state.players.get(room.sessionId) as { isAdmin?: boolean } | undefined;
  return Boolean(player?.isAdmin);
}

function sendCheat(room: Room, payload: { command: string; value?: string; args?: string[] }): void {
  if (!localIsAdmin(room)) {
    addLog("cheat ignored, admin: false (production server)");
    return;
  }
  room.send(MESSAGE.CHEAT, payload);
}

export function startAdminToolsToggle(): () => void {
  const trigger = document.getElementById("admin-tools-trigger");
  if (!(trigger instanceof HTMLButtonElement)) {
    return () => {};
  }
  const onClick = (event: Event): void => {
    if (!(event instanceof MouseEvent) || event.detail !== 3) {
      return;
    }
    event.preventDefault();
    window.getSelection()?.removeAllRanges();
    document.body.classList.toggle("admin-tools-open");
  };
  trigger.addEventListener("click", onClick);
  return () => {
    trigger.removeEventListener("click", onClick);
  };
}

export function startCheatPanel(room: Room): () => void {
  const panel = document.getElementById("cheats");
  if (!panel) {
    return () => {};
  }

  room.onMessage(MESSAGE.AUTH_ADMIN_OK, () => {
    addLog("Admin access granted");
  });

  const onClick = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof HTMLButtonElement)) {
      return;
    }
    if (target.id === "admin-auth") {
      const input = document.getElementById("admin-secret");
      const secret = input instanceof HTMLInputElement ? input.value : "";
      room.send(MESSAGE.AUTH_ADMIN, { secret });
      return;
    }
    if (target.id === "cheat-collisions") {
      target.classList.toggle("selected", toggleCollisionDebug());
      return;
    }
    if (target.id === "cheat-heal") {
      if (!localIsAdmin(room)) {
        addLog("cheat ignored, admin: false (production server)");
        return;
      }
      room.send(MESSAGE.CHEAT_HEAL);
      return;
    }
    if (target.id === "set-wave") {
      const input = document.getElementById("wave-input");
      const value = input instanceof HTMLInputElement ? input.value.trim() : "";
      sendCheat(room, {
        command: "/setwave",
        value,
        args: value ? [value] : [],
      });
      return;
    }
    if (target.id === "add-kills") {
      const input = document.getElementById("kills-input");
      const value = input instanceof HTMLInputElement ? input.value.trim() : "";
      sendCheat(room, {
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
    sendCheat(room, { command });
  };

  panel.addEventListener("click", onClick);
  return () => {
    panel.removeEventListener("click", onClick);
  };
}
