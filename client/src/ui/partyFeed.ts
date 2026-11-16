import type { Room } from "@colyseus/sdk";
import { GAME_CONFIG, MESSAGE } from "@nomadfort/shared";
import { fieldBind, getStateCallbacks } from "../net/colyseus";
import { localPartyId } from "../net/party";
import { listenFields, type PlayerLike } from "../net/schemaMaps";

const MAX_LINES = 6;
const LINE_MS = 10000;
const WATCH_FIELDS = ["name", "partyId"] as const;

export function startPartyFeed(room: Room): void {
  const root = document.getElementById("party-feed");
  if (!(root instanceof HTMLElement)) {
    return;
  }

  const callbacks = getStateCallbacks(room);
  const bind = fieldBind(callbacks);
  const players = callbacks(room.state).players;
  if (!players) {
    return;
  }

  const members = new Map<string, string>();
  let primed = false;
  let localParty = localPartyId(room);

  const drop = (line: Element | null): void => {
    if (!(line instanceof HTMLElement)) {
      return;
    }
    const timeout = Number(line.dataset.timeout);
    if (timeout) {
      window.clearTimeout(timeout);
    }
    line.remove();
  };

  const push = (text: string): void => {
    const line = document.createElement("div");
    line.className = "party-feed-line";
    line.textContent = text;
    line.dataset.timeout = String(
      window.setTimeout(() => {
        drop(line);
      }, LINE_MS),
    );
    root.append(line);
    while (root.childElementCount > MAX_LINES) {
      drop(root.firstElementChild);
    }
  };

  const displayName = (player: PlayerLike | undefined, sessionId: string): string => {
    const named = player?.name?.trim();
    if (named) {
      return named;
    }
    return members.get(sessionId) || GAME_CONFIG.PLAYER.DEFAULT_NAME;
  };

  const inLocalParty = (player: PlayerLike | undefined): boolean => {
    const partyId = localPartyId(room);
    const theirs = player?.partyId?.trim() ?? "";
    return Boolean(partyId && theirs && theirs === partyId);
  };

  const sync = (player: PlayerLike | undefined, sessionId: string, removed = false): void => {
    const nextParty = localPartyId(room);
    if (nextParty !== localParty) {
      localParty = nextParty;
      members.clear();
      primed = false;
      room.state.players?.forEach((member: PlayerLike, id: string) => {
        if (inLocalParty(member)) {
          members.set(id, displayName(member, id));
        }
      });
      primed = true;
      return;
    }

    const now = !removed && inLocalParty(player);
    const was = members.has(sessionId);
    if (!primed) {
      if (now) {
        members.set(sessionId, displayName(player, sessionId));
      }
      return;
    }
    if (now && !was) {
      members.set(sessionId, displayName(player, sessionId));
      if (sessionId !== room.sessionId) {
        push(`${displayName(player, sessionId)} joined the party`);
      }
      return;
    }
    if (!now && was) {
      const name = members.get(sessionId) ?? displayName(player, sessionId);
      members.delete(sessionId);
      if (sessionId !== room.sessionId) {
        push(`${name} left the party`);
      }
      return;
    }
    if (now) {
      members.set(sessionId, displayName(player, sessionId));
    }
  };

  const watch = (player: PlayerLike, sessionId: string): void => {
    listenFields(bind, player, WATCH_FIELDS, () => {
      sync(player, sessionId);
    });
    sync(player, sessionId);
  };

  players.onAdd((player: PlayerLike, sessionId: string) => {
    watch(player, sessionId);
  });
  const raw = room.state.players as { onAdd?: (cb: (player: PlayerLike, sessionId: string) => void) => void } | undefined;
  if (raw && raw !== players) {
    raw.onAdd?.((player: PlayerLike, sessionId: string) => {
      watch(player, sessionId);
    });
  }
  players.onRemove((player: PlayerLike, sessionId: string) => {
    sync(player, sessionId, true);
  });
  primed = true;

  room.onMessage(MESSAGE.PLAYER_DEAD, (payload: { sessionId?: string }) => {
    const sessionId = payload?.sessionId;
    if (!sessionId) {
      return;
    }
    const player = room.state.players.get(sessionId) as PlayerLike | undefined;
    if (!inLocalParty(player) && !members.has(sessionId)) {
      return;
    }
    push(`${displayName(player, sessionId)} died`);
  });
}
