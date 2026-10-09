import type { Room } from "@colyseus/sdk";
import type { PlayerLike } from "./schemaMaps";

export type PartyBuildingLike = {
  type?: string;
  partyId?: string;
  ownerId?: string;
};

export function localPartyId(room: Room): string | undefined {
  const local = room.state.players?.get(room.sessionId) as PlayerLike | undefined;
  const partyId = local?.partyId?.trim() ?? "";
  return partyId.length > 0 ? partyId : undefined;
}

export function isLocalPartyBuilding(room: Room, building: PartyBuildingLike): boolean {
  const partyId = localPartyId(room);
  if (partyId && building.partyId) {
    return building.partyId === partyId;
  }
  return building.ownerId === room.sessionId;
}
