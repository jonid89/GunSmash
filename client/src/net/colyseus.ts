import { Client, getStateCallbacks, type Room } from "@colyseus/sdk";
import { ROOM_NAME } from "@zombs/shared";

const DEFAULT_COLYSEUS_URL = "ws://localhost:2567";

export async function connectGameRoom(): Promise<Room> {
  const url = import.meta.env.VITE_COLYSEUS_URL ?? DEFAULT_COLYSEUS_URL;
  const client = new Client(url);
  return client.joinOrCreate(ROOM_NAME);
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
