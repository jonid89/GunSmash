import { schema, t, type SchemaType } from "@colyseus/schema";

export const ResourceNode = schema(
  {
    id: t.string(),
    type: t.string(),
    x: t.number(),
    y: t.number(),
  },
  "ResourceNode",
);

export type ResourceNode = SchemaType<typeof ResourceNode>;
