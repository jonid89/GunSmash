import { schema, t, type SchemaType } from "@colyseus/schema";
import { Building } from "./Building.js";
import { Consumable } from "./Consumable.js";
import { Party } from "./Party.js";
import { Player } from "./Player.js";
import { PlayerBuff } from "./PlayerBuff.js";
import { ResourceNode } from "./ResourceNode.js";
import { Tank } from "./Tank.js";
import { Zombie } from "./Zombie.js";

export const GameState = schema(
  {
    mapSeed: t.uint32(),
    wavePhase: t.uint8(),
    phaseEndTime: t.float64(),
    players: t.map(Player),
    parties: t.map(Party),
    zombies: t.map(Zombie),
    resources: t.map(ResourceNode),
    buildings: t.map(Building),
    matchPhase: t.uint8(),
    matchEndTime: t.float64(),
    winnerSessionId: t.string(),
    consumables: t.map(Consumable),
    tanks: t.map(Tank),
    tanksEnabled: t.boolean(),
    buffs: t.map(PlayerBuff),
  },
  "GameState",
);

export type GameState = SchemaType<typeof GameState>;
