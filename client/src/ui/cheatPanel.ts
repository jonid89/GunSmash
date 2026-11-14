import { MESSAGE } from "@nomadfort/shared";
import type { Room } from "@colyseus/sdk";
import { getStateCallbacks } from "../net/colyseus";
import { iterateMap, type PlayerLike } from "../net/schemaMaps";
import { toggleCollisionDebug } from "../render/collisionDebug";
import { sessionTag, setAdminSessionTagsVisible } from "../render/views/PlayerView";
import { addLog } from "./eventLog";

function localIsAdmin(room: Room): boolean {
  const player = room.state.players.get(room.sessionId) as { isAdmin?: boolean } | undefined;
  return Boolean(player?.isAdmin);
}

function setAdminToolsOpen(open: boolean): void {
  document.body.classList.toggle("admin-tools-open", open);
  setAdminSessionTagsVisible(open);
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

function bindKickTargets(room: Room, select: HTMLSelectElement): void {
  const refresh = (): void => {
    const previous = select.value;
    const options: HTMLOptionElement[] = [];
    for (const [sessionId, player] of iterateMap<PlayerLike>(room.state.players)) {
      if (sessionId === room.sessionId) {
        continue;
      }
      const option = document.createElement("option");
      option.value = sessionId;
      const name = player.name?.trim() || "Survivor";
      const away = player.isConnected === false ? " · away" : "";
      option.textContent = `${name}${away} · ${sessionTag(sessionId)}`;
      options.push(option);
    }
    select.replaceChildren(...options);
    if (options.some((option) => option.value === previous)) {
      select.value = previous;
    }
    select.disabled = options.length === 0;
  };
  refresh();
  const players = getStateCallbacks(room)(room.state).players;
  players?.onAdd(refresh);
  players?.onRemove(refresh);
}

export function startCheatPanel(room: Room): () => void {
  const panel = document.getElementById("cheats");
  if (!panel) {
    return () => {};
  }

  setAdminToolsOpen(false);
  let adminGranted = localIsAdmin(room);

  const kickSelect = document.getElementById("kick-target");
  if (kickSelect instanceof HTMLSelectElement) {
    bindKickTargets(room, kickSelect);
  }

  room.onMessage(MESSAGE.AUTH_ADMIN_OK, () => {
    adminGranted = true;
    addLog("Admin access granted");
  });

  const onKey = (event: KeyboardEvent): void => {
    if (!isAdminHotkey(event) || isTypingTarget(event.target)) {
      return;
    }
    event.preventDefault();
    if (adminGranted || localIsAdmin(room)) {
      setAdminToolsOpen(!document.body.classList.contains("admin-tools-open"));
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
    if (target.id === "cheat-kick") {
      if (!localIsAdmin(room)) {
        addLog("kick ignored, admin: false (production server)");
        return;
      }
      const select = document.getElementById("kick-target");
      const sessionId = select instanceof HTMLSelectElement ? select.value.trim() : "";
      if (!sessionId) {
        return;
      }
      const label = select instanceof HTMLSelectElement ? select.selectedOptions[0]?.textContent ?? sessionId : sessionId;
      if (!window.confirm(`Kick ${label}?`)) {
        return;
      }
      addLog(`kick, ${label}`);
      room.send(MESSAGE.KICK, { sessionId });
      return;
    }
    if (target.id === "cheats-close") {
      setAdminToolsOpen(false);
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
    if (command === "/god" && localIsAdmin(room)) {
      target.classList.toggle("selected");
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
