import { schema, t, type SchemaType } from "@colyseus/schema";
import { Player } from "./Player.js";

export const GameState = schema(
  {
    tick: t.uint32(),
    players: t.map(Player),
  },
  "GameState",
);

export type GameState = SchemaType<typeof GameState>;
