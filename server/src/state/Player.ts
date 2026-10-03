import { schema, t, type SchemaType } from "@colyseus/schema";

export const Player = schema(
  {
    id: t.string(),
    x: t.number(),
    y: t.number(),
    aim: t.number(),
    hp: t.uint16(),
    wood: t.uint32(),
    stone: t.uint32(),
    gold: t.uint32(),
    gems: t.uint32(),
    zombiesKilled: t.uint32(),
    maxHp: t.uint16(),
    swordUnlocked: t.boolean(),
    bowUnlocked: t.boolean(),
    maceUnlocked: t.boolean(),
    fireballUnlocked: t.boolean(),
    spearUnlocked: t.boolean(),
    staffUnlocked: t.boolean(),
    armorUnlocked: t.boolean(),
    potions: t.uint8(),
    isAdmin: t.boolean(),
  },
  "Player",
);

export type Player = SchemaType<typeof Player>;
