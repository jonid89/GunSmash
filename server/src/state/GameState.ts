import { schema, t, type SchemaType } from "@colyseus/schema";
import { Player } from "./Player.js";
import { Zombie } from "./Zombie.js";

export const GameState = schema(
  {
    tick: t.uint32(),
    players: t.map(Player),
    zombies: t.map(Zombie),
  },
  "GameState",
);

export type GameState = SchemaType<typeof GameState>;
