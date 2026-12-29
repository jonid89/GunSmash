import { schema, t, type SchemaType } from "@colyseus/schema";

export const PlayerBuff = schema(
  {
    speedUntil: t.float64(),
    radarUntil: t.float64(),
    fireballShots: t.uint8(),
    staffShots: t.uint8(),
  },
  "PlayerBuff",
);

export type PlayerBuff = SchemaType<typeof PlayerBuff>;
