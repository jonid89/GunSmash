import { schema, t, type SchemaType } from "@colyseus/schema";

export const Decoration = schema(
  {
    id: t.string(),
    visualId: t.string(),
    x: t.number(),
    y: t.number(),
  },
  "Decoration",
);

export type Decoration = SchemaType<typeof Decoration>;
