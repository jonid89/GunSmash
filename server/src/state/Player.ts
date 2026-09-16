import { schema, t, type SchemaType } from "@colyseus/schema";

export const Player = schema(
  {
    id: t.string(),
    x: t.number(),
    y: t.number(),
    aim: t.number(),
    hp: t.uint8(),
    wood: t.uint32(),
    stone: t.uint32(),
    lastProcessedSeq: t.uint32(),
  },
  "Player",
);

export type Player = SchemaType<typeof Player>;
