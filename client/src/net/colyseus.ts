import { Client, getStateCallbacks, type Room } from "@colyseus/sdk";
import { ROOM_NAME } from "@zombs/shared";

const DEFAULT_COLYSEUS_URL = "ws://localhost:2567";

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

export async function connectGameRoom(playerName: string): Promise<Room> {
  const url = colyseusUrl();
  const client = new Client(url);
  return client.joinOrCreate(ROOM_NAME, { name: playerName });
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

function hasLocalPlayer(room: Room): boolean {
  const players = room.state?.players as
    | { get: (id: string) => unknown }
    | undefined;
  return Boolean(players?.get(room.sessionId));
}

export { getStateCallbacks };
