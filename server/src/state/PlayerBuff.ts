import { schema, t, type SchemaType } from "@colyseus/schema";

export const PlayerBuff = schema(
  {
    speedUntil: t.number(),
  },
  "PlayerBuff",
);

export type PlayerBuff = SchemaType<typeof PlayerBuff>;
