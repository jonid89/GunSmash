import { schema, t, type SchemaType } from "@colyseus/schema";

export const Tank = schema(
  {
    id: t.string(),
    x: t.number(),
    y: t.number(),
    aim: t.number(),
    hp: t.uint16(),
  },
  "Tank",
);

export type Tank = SchemaType<typeof Tank>;
