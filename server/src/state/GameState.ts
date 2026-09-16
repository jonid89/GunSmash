import { schema, t, type SchemaType } from "@colyseus/schema";
import { Player } from "./Player.js";
import { ResourceNode } from "./ResourceNode.js";
import { Zombie } from "./Zombie.js";

export const GameState = schema(
  {
    tick: t.uint32(),
    players: t.map(Player),
    zombies: t.map(Zombie),
    resources: t.map(ResourceNode),
  },
  "GameState",
);

export type GameState = SchemaType<typeof GameState>;
