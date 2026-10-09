import { schema, t, type SchemaType } from "@colyseus/schema";

export const Building = schema(
  {
    id: t.string(),
    type: t.string(),
    x: t.number(),
    y: t.number(),
    hp: t.uint16(),
    level: t.uint8(),
    ownerId: t.string(),
    partyId: t.string(),
  },
  "Building",
);

export type Building = SchemaType<typeof Building>;
