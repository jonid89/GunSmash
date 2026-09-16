import { Client, getStateCallbacks, type Room } from "@colyseus/sdk";
import { ROOM_NAME } from "@zombs/shared";

const DEFAULT_COLYSEUS_URL = "ws://localhost:2567";

export async function connectGameRoom(): Promise<Room> {
  const url = import.meta.env.VITE_COLYSEUS_URL ?? DEFAULT_COLYSEUS_URL;
  const client = new Client(url);
  return client.joinOrCreate(ROOM_NAME);
}

export { getStateCallbacks };
