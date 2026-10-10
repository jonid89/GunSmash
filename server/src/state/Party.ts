import { schema, t, type SchemaType } from "@colyseus/schema";

export const Party = schema(
  {
    id: t.string(),
    zombiesKilled: t.uint32(),
    bossesKilled: t.uint32(),
    towersUpgraded: t.uint32(),
    maxWaveReached: t.uint32(),
  },
  "Party",
);

export type Party = SchemaType<typeof Party>;
