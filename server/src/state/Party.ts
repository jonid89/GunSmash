import { schema, t, type SchemaType } from "@colyseus/schema";

export const Party = schema(
  {
    id: t.string(),
    questIndex: t.uint16(),
    progress: t.uint32(),
  },
  "Party",
);

export type Party = SchemaType<typeof Party>;
