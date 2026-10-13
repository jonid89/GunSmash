import { Client, MatchMakeError, getStateCallbacks, type Room } from "@colyseus/sdk";
import { CLOSE_KICKED, MESSAGE, ROOM_NAME, sanitizePartyId } from "@zombs/shared";
import { addErrorLog, addLog } from "../ui/eventLog";

const DEFAULT_COLYSEUS_URL = "ws://localhost:2567";
const ROOM_PARAM = "room";
const PARTY_PARAM = "party";

export type InviteJoin = {
  roomId: string;
  partyId?: string;
};

export function colyseusUrl(): string {
  return import.meta.env.VITE_SERVER_URL || DEFAULT_COLYSEUS_URL;
}

export function colyseusHttpUrl(): string {
  return colyseusUrl().replace(/^ws/i, "http").replace(/\/$/, "");
}

export function colyseusHost(): string {
  try {
    return new URL(colyseusHttpUrl()).host;
  } catch {
    return colyseusUrl();
  }
}

const WAKE_INTERVAL_MS = 2000;
const WAKE_TIMEOUT_MS = 90_000;

export async function wakeGameServer(): Promise<void> {
  const url = `${colyseusHttpUrl()}/health`;
  addLog(`server, wake, ${url}`);
  const deadline = Date.now() + WAKE_TIMEOUT_MS;
  while (Date.now() <= deadline) {
    try {
      const response = await fetch(url, { method: "GET", cache: "no-store" });
      if (response.ok) {
        addLog("server, ready");
        return;
      }
    } catch {
      /* Render is still spinning up */
    }
    await new Promise((resolve) => {
      window.setTimeout(resolve, WAKE_INTERVAL_MS);
    });
  }
  throw new Error("Game server did not wake up. Wait a moment and click Play.");
}

export function rawRoomParam(search = window.location.search): string | null {
  return new URLSearchParams(search).get(ROOM_PARAM);
}

export function rawPartyParam(search = window.location.search): string | null {
  return new URLSearchParams(search).get(PARTY_PARAM);
}

export function inviteFromUrl(search = window.location.search): InviteJoin | undefined {
  const roomRaw = rawRoomParam(search);
  const partyRaw = rawPartyParam(search);
  if (roomRaw !== null) {
    const roomId = sanitizePartyId(roomRaw);
    if (!roomId) {
      return undefined;
    }
    const partyId = sanitizePartyId(partyRaw);
    return partyId ? { roomId, partyId } : { roomId };
  }
  const legacyRoom = sanitizePartyId(partyRaw);
  return legacyRoom ? { roomId: legacyRoom } : undefined;
}

export function inviteLinkForRoom(roomId: string, partyId: string): string {
  const url = new URL(window.location.href);
  url.searchParams.set(ROOM_PARAM, roomId);
  url.searchParams.set(PARTY_PARAM, partyId);
  url.hash = "";
  return url.toString();
}

export function clearInviteFromUrl(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has(ROOM_PARAM) && !url.searchParams.has(PARTY_PARAM)) {
    return;
  }
  url.searchParams.delete(ROOM_PARAM);
  url.searchParams.delete(PARTY_PARAM);
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}

export function setInviteInUrl(roomId: string, partyId: string): void {
  const next = inviteLinkForRoom(roomId, partyId);
  if (next !== window.location.href) {
    window.history.replaceState(null, "", next);
  }
}

const TOKEN_KEY = "reconnectionToken";
const TOKEN_ROOM_KEY = "reconnectionRoomId";
const KICKED_KEY = "kickedFromRoom";

export function consumeKickedNotice(): boolean {
  try {
    if (window.sessionStorage.getItem(KICKED_KEY) !== "1") {
      return false;
    }
    window.sessionStorage.removeItem(KICKED_KEY);
    return true;
  } catch {
    return false;
  }
}

function markKickedAndReload(): void {
  try {
    window.sessionStorage.setItem(KICKED_KEY, "1");
  } catch {
    /* ignore quota / private mode */
  }
  clearReconnection();
  window.location.reload();
}

export function hasReconnection(): boolean {
  return Boolean(loadReconnection());
}

export async function tryReconnect(): Promise<Room | undefined> {
  const saved = loadReconnection();
  if (!saved) {
    return undefined;
  }
  addLog(`connect, method: reconnect, room: ${saved.roomId}`);
  try {
    const client = new Client(colyseusUrl());
    const room = await client.reconnect(saved.token);
    bindRoomConnectionLogs(room, "reconnect");
    saveReconnection(room);
    return room;
  } catch (error) {
    addErrorLog(`connect, fail, method: reconnect, room: ${saved.roomId}, ${formatConnectError(error)}`);
    clearReconnection();
    return undefined;
  }
}

export async function connectGameRoom(
  playerName: string,
  invite?: InviteJoin,
): Promise<{ room: Room; resumed: boolean }> {
  const resumed = await tryReconnect();
  if (resumed) {
    return { room: resumed, resumed: true };
  }
  const client = new Client(colyseusUrl());
  const options: { name: string; partyId?: string } = { name: playerName };
  if (invite?.partyId) {
    options.partyId = invite.partyId;
  }
  const method = invite ? "joinById" : "joinOrCreate";
  addLog(`connect, method: ${method}${formatInviteLog(invite)}`);
  try {
    const room = invite
      ? await client.joinById(invite.roomId, options)
      : await client.joinOrCreate(ROOM_NAME, options);
    bindRoomConnectionLogs(room, method);
    saveReconnection(room);
    return { room, resumed: false };
  } catch (error) {
    addErrorLog(`connect, fail, method: ${method}${formatInviteLog(invite)}, ${formatConnectError(error)}`);
    if (invite) {
      throw new Error(partyJoinMessage(error));
    }
    throw new Error(joinMessage(error));
  }
}

export function bindRoomConnectionLogs(room: Room, method: string): void {
  addLog(`connect, ok, method: ${method}, room: ${room.roomId}, session: ${room.sessionId}`);
  room.onMessage(MESSAGE.KICKED, () => {
    markKickedAndReload();
  });
  room.onLeave((code) => {
    addLog(`disconnect, room: ${room.roomId}, session: ${room.sessionId}, code: ${code}`);
    if (code === CLOSE_KICKED) {
      markKickedAndReload();
    }
  });
  room.onError((code, message) => {
    addErrorLog(`room, code: ${code}, ${message ?? ""}`);
  });
}

function loadReconnection(): { token: string; roomId: string } | undefined {
  try {
    const token = window.localStorage.getItem(TOKEN_KEY)?.trim() ?? "";
    const roomId = window.localStorage.getItem(TOKEN_ROOM_KEY)?.trim() ?? "";
    if (!token || !roomId) {
      return undefined;
    }
    return { token, roomId };
  } catch {
    return undefined;
  }
}

function saveReconnection(room: Room): void {
  const token = room.reconnectionToken?.trim() ?? "";
  if (!token) {
    return;
  }
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
    window.localStorage.setItem(TOKEN_ROOM_KEY, room.roomId);
    addLog(`reconnect, saved, room: ${room.roomId}`);
  } catch {
    /* ignore quota / private mode */
  }
}

function clearReconnection(): void {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(TOKEN_ROOM_KEY);
  } catch {
    /* ignore */
  }
}

export function waitForInitialState(room: Room): Promise<void> {
  if (hasLocalPlayer(room)) {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    const onChange = (): void => {
      if (!hasLocalPlayer(room)) {
        return;
      }
      room.onStateChange.remove(onChange);
      resolve();
    };
    room.onStateChange(onChange);
  });
}

function formatInviteLog(invite?: InviteJoin): string {
  if (!invite) {
    return "";
  }
  const party = invite.partyId ? `, party: ${invite.partyId}` : ", party: none";
  return `, room: ${invite.roomId}${party}`;
}

function formatConnectError(error: unknown): string {
  if (error instanceof MatchMakeError) {
    return `code: ${error.code}, ${error.message}`;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

function joinMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();
  if (lower.includes("1006") || lower.includes("closed unexpectedly") || lower.includes("failed to fetch")) {
    return "Could not reach the game server. Wait for it to wake, then click Play.";
  }
  if (lower.includes("origin")) {
    return "This site is not allowed to connect to the game server.";
  }
  return `Could not join a room. ${raw}`;
}

function partyJoinMessage(error: unknown): string {
  const code = error instanceof MatchMakeError ? error.code : 0;
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();
  if (code === 4212 || lower.includes("not found") || lower.includes("invalid room")) {
    return "That party is gone. Join a public game instead.";
  }
  if (lower.includes("full") || lower.includes("maxclients") || lower.includes("maximum")) {
    return "That party is full. Join a public game instead.";
  }
  return "Could not join that party. Join a public game instead.";
}

function hasLocalPlayer(room: Room): boolean {
  const players = room.state?.players as
    | { get: (id: string) => unknown }
    | undefined;
  return Boolean(players?.get(room.sessionId));
}

/** Schema listen proxy without Colyseus's Schema-class constraint. */
export type FieldBind = (instance: object) => {
  listen: (field: string, cb: () => void) => unknown;
};

export function fieldBind(callbacks: ReturnType<typeof getStateCallbacks>): FieldBind {
  return (instance) => (callbacks as unknown as FieldBind)(instance);
}

export { getStateCallbacks };
