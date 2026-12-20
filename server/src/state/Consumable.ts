import { schema, t, type SchemaType } from "@colyseus/schema";

export const Consumable = schema(
  {
    id: t.string(),
    kind: t.string(),
    x: t.number(),
    y: t.number(),
    available: t.boolean(),
  },
  "Consumable",
);

export type Consumable = SchemaType<typeof Consumable>;
