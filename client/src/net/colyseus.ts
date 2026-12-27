import { Client, MatchMakeError, getStateCallbacks, type EndpointSettings, type Room } from "@colyseus/sdk";
import { CLOSE_KICKED, MESSAGE, ROOM_NAME, sanitizeMechId, sanitizePartyId } from "@gunsmash/shared";
import { addErrorLog, addLog } from "../ui/eventLog";

const DEFAULT_COLYSEUS_URL = "ws://localhost:2567";
const ROOM_PARAM = "room";
const PARTY_PARAM = "party";
const REGION_PARAM = "region";

export type RegionId = "eu" | "us";

export type RegionEndpoint = {
  id: RegionId;
  url: string;
};

export type InviteJoin = {
  roomId: string;
  partyId?: string;
  region?: RegionId;
};

let activeUrl = "";

export function colyseusRegions(): RegionEndpoint[] {
  const eu = readEnv("VITE_SERVER_URL_EU");
  const us = readEnv("VITE_SERVER_URL_US");
  const listed: RegionEndpoint[] = [];
  if (eu) {
    listed.push({ id: "eu", url: normalizeWs(eu) });
  }
  if (us) {
    listed.push({ id: "us", url: normalizeWs(us) });
  }
  if (listed.length > 0) {
    return listed;
  }
  return [{ id: "eu", url: normalizeWs(readEnv("VITE_SERVER_URL") || DEFAULT_COLYSEUS_URL) }];
}

export function hasMultipleRegions(): boolean {
  return colyseusRegions().length > 1;
}

export function colyseusUrl(): string {
  return activeUrl || colyseusRegions()[0]?.url || DEFAULT_COLYSEUS_URL;
}

export function colyseusHttpUrl(wsUrl = colyseusUrl()): string {
  return wsUrl.replace(/^ws/i, "http").replace(/\/$/, "");
}

export function colyseusHost(): string {
  try {
    return new URL(colyseusHttpUrl()).host;
  } catch {
    return colyseusUrl();
  }
}

const WAKE_INTERVAL_MS = 2000;
const WAKE_TIMEOUT_SINGLE_MS = 90_000;
const WAKE_TIMEOUT_MULTI_MS = 8_000;

export async function wakeGameServer(): Promise<void> {
  const regions = colyseusRegions();
  const deadline = Date.now() + (regions.length > 1 ? WAKE_TIMEOUT_MULTI_MS : WAKE_TIMEOUT_SINGLE_MS);
  addLog(`server, wake, ${regions.map((region) => `${region.id} ${healthUrl(region.url)}`).join(" | ")}`);
  while (Date.now() <= deadline) {
    const results = await Promise.all(regions.map((region) => probeHealth(region.url)));
    const ready = regions.filter((_, index) => results[index]);
    if (ready.length > 0) {
      addLog(`server, ready, ${ready.map((region) => region.id).join(", ")}`);
      return;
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
  const region = parseRegionId(new URLSearchParams(search).get(REGION_PARAM));
  if (roomRaw !== null) {
    const roomId = sanitizePartyId(roomRaw);
    if (!roomId) {
      return undefined;
    }
    const partyId = sanitizePartyId(partyRaw);
    return {
      roomId,
      ...(partyId ? { partyId } : {}),
      ...(region ? { region } : {}),
    };
  }
  const legacyRoom = sanitizePartyId(partyRaw);
  return legacyRoom ? { roomId: legacyRoom, ...(region ? { region } : {}) } : undefined;
}

export function inviteLinkForRoom(roomId: string, partyId: string, region = activeRegionId()): string {
  const url = new URL(window.location.href);
  url.searchParams.set(ROOM_PARAM, roomId);
  url.searchParams.set(PARTY_PARAM, partyId);
  if (region && hasMultipleRegions()) {
    url.searchParams.set(REGION_PARAM, region);
  } else {
    url.searchParams.delete(REGION_PARAM);
  }
  url.hash = "";
  return url.toString();
}

export function clearInviteFromUrl(): void {
  const url = new URL(window.location.href);
  if (
    !url.searchParams.has(ROOM_PARAM) &&
    !url.searchParams.has(PARTY_PARAM) &&
    !url.searchParams.has(REGION_PARAM)
  ) {
    return;
  }
  url.searchParams.delete(ROOM_PARAM);
  url.searchParams.delete(PARTY_PARAM);
  url.searchParams.delete(REGION_PARAM);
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
const TOKEN_ENDPOINT_KEY = "reconnectionEndpoint";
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
  addLog(`connect, method: reconnect, room: ${saved.roomId}, server: ${saved.endpoint}`);
  try {
    rememberActive(saved.endpoint);
    const client = new Client(saved.endpoint);
    const room = await client.reconnect(saved.token);
    bindRoomConnectionLogs(room, "reconnect");
    saveReconnection(room, saved.endpoint);
    return room;
  } catch (error) {
    addErrorLog(`connect, fail, method: reconnect, room: ${saved.roomId}, ${formatConnectError(error)}`);
    return undefined;
  }
}

export async function connectGameRoom(
  playerName: string,
  invite?: InviteJoin,
  mech?: string,
): Promise<{ room: Room; resumed: boolean }> {
  if (!invite || loadReconnection()?.roomId === invite.roomId) {
    const resumed = await tryReconnect();
    if (resumed) {
      return { room: resumed, resumed: true };
    }
    clearReconnection();
  } else {
    clearReconnection();
  }
  const picked = invite ? clientForInvite(invite) : await clientForPublicPlay();
  rememberActive(picked.url, picked.id);
  const options: { name: string; partyId?: string; mech: string } = {
    name: playerName,
    mech: sanitizeMechId(mech),
  };
  if (invite?.partyId) {
    options.partyId = invite.partyId;
  }
  const method = invite ? "joinById" : "joinOrCreate";
  addLog(`connect, method: ${method}, region: ${picked.id}${formatInviteLog(invite)}`);
  try {
    const room = invite
      ? await picked.client.joinById(invite.roomId, options)
      : await picked.client.joinOrCreate(ROOM_NAME, options);
    bindRoomConnectionLogs(room, method);
    saveReconnection(room, picked.url);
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

function loadReconnection(): { token: string; roomId: string; endpoint: string } | undefined {
  try {
    const token = window.localStorage.getItem(TOKEN_KEY)?.trim() ?? "";
    const roomId = window.localStorage.getItem(TOKEN_ROOM_KEY)?.trim() ?? "";
    const endpoint = normalizeWs(window.localStorage.getItem(TOKEN_ENDPOINT_KEY)?.trim() || colyseusUrl());
    if (!token || !roomId) {
      return undefined;
    }
    if (!colyseusRegions().some((region) => urlsMatch(region.url, endpoint))) {
      addLog(`reconnect, keep token, endpoint not in region list: ${endpoint}`);
    }
    return { token, roomId, endpoint };
  } catch {
    return undefined;
  }
}

function saveReconnection(room: Room, endpoint = colyseusUrl()): void {
  const token = room.reconnectionToken?.trim() ?? "";
  if (!token) {
    return;
  }
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
    window.localStorage.setItem(TOKEN_ROOM_KEY, room.roomId);
    window.localStorage.setItem(TOKEN_ENDPOINT_KEY, canonicalWs(endpoint));
    addLog(`reconnect, saved, room: ${room.roomId}, server: ${endpoint}`);
  } catch {
    /* ignore quota / private mode */
  }
}

export function leaveCurrentMatch(room: Room): void {
  clearReconnection();
  try {
    room.send(MESSAGE.LEAVE);
  } catch {
    /* ignore send after close */
  }
  void room.leave();
  window.location.reload();
}

function clearReconnection(): void {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(TOKEN_ROOM_KEY);
    window.localStorage.removeItem(TOKEN_ENDPOINT_KEY);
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

function clientForInvite(invite: InviteJoin): { id: RegionId; url: string; client: Client } {
  const regions = colyseusRegions();
  const match = invite.region ? regions.find((region) => region.id === invite.region) : undefined;
  const picked = match ?? (regions.length === 1 ? regions[0] : undefined);
  if (!picked) {
    throw new Error("That party is gone. Join a public game instead.");
  }
  return { ...picked, client: new Client(picked.url) };
}

async function clientForPublicPlay(): Promise<{ id: RegionId; url: string; client: Client }> {
  const regions = colyseusRegions();
  const first = regions[0];
  if (!first) {
    throw new Error("Could not join a room. No game server is configured.");
  }
  if (regions.length === 1) {
    return { ...first, client: new Client(first.url) };
  }
  addLog(`server, latency pick, ${regions.map((region) => region.id).join(", ")}`);
  const client = await Client.selectByLatency(regions.map((region) => region.url));
  const url = endpointUrl(client.settings);
  const id = regions.find((region) => urlsMatch(region.url, url))?.id ?? first.id;
  addLog(`server, latency pick, chose ${id} ${url}`);
  return { id, url, client };
}

function rememberActive(url: string, region?: RegionId): void {
  activeUrl = canonicalWs(url);
  try {
    if (region) {
      window.sessionStorage.setItem("colyseusRegion", region);
    }
  } catch {
    /* ignore */
  }
}

function activeRegionId(): RegionId | undefined {
  const fromList = colyseusRegions().find((region) => urlsMatch(region.url, colyseusUrl()))?.id;
  if (fromList) {
    return fromList;
  }
  try {
    return parseRegionId(window.sessionStorage.getItem("colyseusRegion"));
  } catch {
    return undefined;
  }
}

function parseRegionId(raw: string | null | undefined): RegionId | undefined {
  const id = raw?.trim().toLowerCase();
  return id === "eu" || id === "us" ? id : undefined;
}

function readEnv(key: string): string {
  const value = (import.meta.env as Record<string, string | undefined>)[key];
  return typeof value === "string" ? value.trim() : "";
}

function normalizeWs(url: string): string {
  return url.trim().replace(/\/$/, "");
}

/** Treat `wss://host:443` and `wss://host` as the same Cloud endpoint. */
function canonicalWs(url: string): string {
  const normalized = normalizeWs(url);
  try {
    const http = normalized.replace(/^ws/i, "http");
    const parsed = new URL(http);
    const secure = /^wss:/i.test(normalized);
    const port = parsed.port || (secure ? "443" : "80");
    const dropPort = (secure && port === "443") || (!secure && port === "80");
    const path = parsed.pathname === "/" ? "" : parsed.pathname.replace(/\/$/, "");
    return `${secure ? "wss" : "ws"}://${parsed.hostname.toLowerCase()}${dropPort ? "" : `:${port}`}${path}`;
  } catch {
    return normalized.toLowerCase();
  }
}

function healthUrl(wsUrl: string): string {
  return `${colyseusHttpUrl(wsUrl)}/health`;
}

async function probeHealth(wsUrl: string): Promise<boolean> {
  try {
    const response = await fetch(healthUrl(wsUrl), { method: "GET", cache: "no-store" });
    return response.ok;
  } catch {
    return false;
  }
}

function endpointUrl(settings: EndpointSettings): string {
  const proto = settings.secure ? "wss" : "ws";
  const port = settings.port != null ? `:${settings.port}` : "";
  const path = settings.pathname ?? "";
  return canonicalWs(`${proto}://${settings.hostname}${port}${path}`);
}

function urlsMatch(a: string, b: string): boolean {
  return canonicalWs(a) === canonicalWs(b);
}

function formatInviteLog(invite?: InviteJoin): string {
  if (!invite) {
    return "";
  }
  const party = invite.partyId ? `, party: ${invite.partyId}` : ", party: none";
  const region = invite.region ? `, region: ${invite.region}` : "";
  return `, room: ${invite.roomId}${party}${region}`;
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
