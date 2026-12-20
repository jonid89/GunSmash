import { schema, t, type SchemaType } from "@colyseus/schema";
import { Building } from "./Building.js";
import { Party } from "./Party.js";
import { Player } from "./Player.js";
import { ResourceNode } from "./ResourceNode.js";
import { Zombie } from "./Zombie.js";

export const GameState = schema(
  {
    mapSeed: t.uint32(),
    wavePhase: t.uint8(),
    phaseEndTime: t.number(),
    players: t.map(Player),
    parties: t.map(Party),
    zombies: t.map(Zombie),
    resources: t.map(ResourceNode),
    buildings: t.map(Building),
    matchPhase: t.uint8(),
    matchEndTime: t.number(),
    winnerSessionId: t.string(),
  },
  "GameState",
);

export type GameState = SchemaType<typeof GameState>;
