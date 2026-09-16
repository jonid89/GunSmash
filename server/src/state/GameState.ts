import { schema, t, type SchemaType } from "@colyseus/schema";
import { Building } from "./Building.js";
import { Player } from "./Player.js";
import { ResourceNode } from "./ResourceNode.js";
import { Zombie } from "./Zombie.js";

export const GameState = schema(
  {
    tick: t.uint32(),
    waveIndex: t.uint16(),
    wavePhase: t.uint8(),
    phaseTimeRemaining: t.number(),
    players: t.map(Player),
    zombies: t.map(Zombie),
    resources: t.map(ResourceNode),
    buildings: t.map(Building),
  },
  "GameState",
);

export type GameState = SchemaType<typeof GameState>;
