import { schema, t, type SchemaType } from "@colyseus/schema";

export const Zombie = schema(
  {
    id: t.string(),
    x: t.number(),
    y: t.number(),
    hp: t.uint16(),
    type: t.uint8(),
    partyId: t.string(),
  },
  "Zombie",
);

export type Zombie = SchemaType<typeof Zombie>;
