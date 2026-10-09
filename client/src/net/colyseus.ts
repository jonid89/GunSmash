import { Client, MatchMakeError, getStateCallbacks, type Room } from "@colyseus/sdk";
import { ROOM_NAME } from "@zombs/shared";
import { addErrorLog, addLog } from "../ui/eventLog";

const DEFAULT_COLYSEUS_URL = "ws://localhost:2567";
const PARTY_PARAM = "party";

export function colyseusUrl(): string {
  return import.meta.env.VITE_SERVER_URL || DEFAULT_COLYSEUS_URL;
}

export function colyseusHost(): string {
  const url = colyseusUrl();
  try {
    return new URL(url.replace(/^ws/i, "http")).host;
  } catch {
    return url;
  }
}

export function rawPartyParam(search = window.location.search): string | null {
  return new URLSearchParams(search).get(PARTY_PARAM);
}

export function partyRoomIdFromUrl(search = window.location.search): string | undefined {
  const raw = rawPartyParam(search)?.trim() ?? "";
  if (!raw || !/^[A-Za-z0-9_-]{2,64}$/.test(raw)) {
    return undefined;
  }
  return raw;
}

export function inviteLinkForRoom(roomId: string): string {
  const url = new URL(window.location.href);
  url.searchParams.set(PARTY_PARAM, roomId);
  url.hash = "";
  return url.toString();
}

export function clearPartyFromUrl(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has(PARTY_PARAM)) {
    return;
  }
  url.searchParams.delete(PARTY_PARAM);
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}

export function setPartyInUrl(roomId: string): void {
  const next = inviteLinkForRoom(roomId);
  if (next !== window.location.href) {
    window.history.replaceState(null, "", next);
  }
}

export async function connectGameRoom(playerName: string, partyId?: string): Promise<Room> {
  const url = colyseusUrl();
  const client = new Client(url);
  const options = { name: playerName };
  const method = partyId ? "joinById" : "joinOrCreate";
  addLog(`connect, method: ${method}${partyId ? `, party: ${partyId}` : ""}`);
  try {
    const room = partyId
      ? await client.joinById(partyId, options)
      : await client.joinOrCreate(ROOM_NAME, options);
    bindRoomConnectionLogs(room, method);
    return room;
  } catch (error) {
    addErrorLog(`connect, fail, method: ${method}${partyId ? `, party: ${partyId}` : ""}, ${formatConnectError(error)}`);
    if (partyId) {
      throw new Error(partyJoinMessage(error));
    }
    throw error;
  }
}

export function bindRoomConnectionLogs(room: Room, method: string): void {
    addLog(`connect, ok, method: ${method}, room: ${room.roomId}, session: ${room.sessionId}`);
  room.onLeave((code) => {
    addLog(`disconnect, room: ${room.roomId}, session: ${room.sessionId}, code: ${code}`);
  });
  room.onError((code, message) => {
    addErrorLog(`room, code: ${code}, ${message ?? ""}`);
  });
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

function formatConnectError(error: unknown): string {
  if (error instanceof MatchMakeError) {
    return `code: ${error.code}, ${error.message}`;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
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

export { getStateCallbacks };
