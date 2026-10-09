/**
 * Game balance — edit the domain files in this folder to tune the game.
 * Engine wiring (Colyseus messages, schema) lives elsewhere; numbers live here.
 *
 * Adding a building level: append the next numeric key under that building's `levels`.
 * Adding a zombie type: append a numeric key under `ZOMBIES.types` (id, stats, spawnWeight, visualId).
 * Bosses: `bossCost` on the type, `bossBudget` on the wave. Exact cost match spawns that boss; else a mix that sums exactly.
 * Client art is selected by `visualId` (e.g. wall00, wall01) in the client visual registry.
 * Chat picker emojis: `chat.ts` (`GAME_CONFIG.CHAT.EMOJIS`).
 */
import { APPEARANCE } from "./appearance.js";
import { BUILDINGS } from "./buildings.js";
import { CHAT } from "./chat.js";
import { SHOP, WEAPON_UPGRADES } from "./economy.js";
import { PARTY_QUEST_KINDS, PARTY_QUESTS } from "./partyQuests.js";
import { PLAYER } from "./player.js";
import { QUESTS } from "./quests.js";
import { ITEMS, WEAPON_PROGRESSION, WEAPONS } from "./weapons.js";
import { DECORATIONS, RESOURCES, VIEW, WORLD } from "./world.js";
import { WAVES, ZOMBIES } from "./zombies.js";

export const GAME_CONFIG = {
  WORLD,
  VIEW,
  PLAYER,
  CHAT,
  APPEARANCE,
  WEAPONS,
  WEAPON_PROGRESSION,
  WEAPON_UPGRADES,
  BUILDINGS,
  ZOMBIES,
  WAVES,
  RESOURCES,
  DECORATIONS,
  ITEMS,
  SHOP,
  QUESTS,
  PARTY_QUESTS,
  PARTY_QUEST_KINDS,
} as const;

export type GameConfig = typeof GAME_CONFIG;
