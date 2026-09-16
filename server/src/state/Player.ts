import { schema, t, type SchemaType } from "@colyseus/schema";

export const Player = schema(
  {
    id: t.string(),
    x: t.number(),
    y: t.number(),
    lastProcessedSeq: t.uint32(),
  },
  "Player",
);

export type Player = SchemaType<typeof Player>;
