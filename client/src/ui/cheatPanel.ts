import { MESSAGE } from "@zombs/shared";
import type { Room } from "@colyseus/sdk";
import { toggleCollisionDebug } from "../render/collisionDebug";
import { addLog } from "./eventLog";

function localIsAdmin(room: Room): boolean {
  const player = room.state.players.get(room.sessionId) as { isAdmin?: boolean } | undefined;
  return Boolean(player?.isAdmin);
}

function revealAdminUi(): void {
  document.body.classList.add("admin-tools-open");
}

function sendCheat(room: Room, payload: { command: string; value?: string; args?: string[] }): void {
  if (!localIsAdmin(room)) {
    addLog("cheat ignored, admin: false (production server)");
    return;
  }
  room.send(MESSAGE.CHEAT, payload);
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  if (target.isContentEditable) {
    return true;
  }
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function isAdminHotkey(event: KeyboardEvent): boolean {
  if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) {
    return false;
  }
  return event.code === "F8" || event.code === "Backquote";
}

export function startCheatPanel(room: Room): () => void {
  const panel = document.getElementById("cheats");
  if (!panel) {
    return () => {};
  }

  if (localIsAdmin(room)) {
    revealAdminUi();
  }

  room.onMessage(MESSAGE.AUTH_ADMIN_OK, () => {
    revealAdminUi();
    addLog("Admin access granted");
  });

  const onKey = (event: KeyboardEvent): void => {
    if (!isAdminHotkey(event) || isTypingTarget(event.target)) {
      return;
    }
    event.preventDefault();
    if (localIsAdmin(room)) {
      document.body.classList.toggle("admin-tools-open");
      return;
    }
    const secret = window.prompt("Password");
    if (!secret) {
      return;
    }
    room.send(MESSAGE.AUTH_ADMIN, { secret });
  };

  const onClick = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof HTMLButtonElement)) {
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

  window.addEventListener("keydown", onKey);
  panel.addEventListener("click", onClick);
  return () => {
    window.removeEventListener("keydown", onKey);
    panel.removeEventListener("click", onClick);
  };
}
