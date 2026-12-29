/**
 * Game balance — edit the domain files in this folder to tune the game.
 * Engine wiring (Colyseus messages, schema) lives elsewhere; numbers live here.
 *
 * Adding a building level: append the next numeric key under that building's `levels`.
 * Adding a zombie type: append a numeric key under `ZOMBIES.types` (id, stats, spawnWeight, visualId).
 * Bosses: `bossCost` on the type, `bossBudget` on the wave. Exact cost match spawns that boss; else a mix that sums exactly.
 * Client art is selected by `visualId` (e.g. wallWood, arrowTower) in the client visual registry.
 * Chat picker emojis: `chat.ts` (`GAME_CONFIG.CHAT.EMOJIS`).
 * SFX clip loudness: `sfx.ts` (`GAME_CONFIG.SFX.volume`).
 * HUD glow, edges, and size grades: `ui.ts` (`GAME_CONFIG.UI`).
 */
import { APPEARANCE } from "./appearance.js";
import { BUILDINGS } from "./buildings.js";
import { CHAT } from "./chat.js";
import { SHOP, WEAPON_UPGRADES } from "./economy.js";
import { PARTY_QUESTS } from "./partyQuests.js";
import { MECH_SKILLS } from "./mechs.js";
import { PLAYER } from "./player.js";
import { QUESTS } from "./quests.js";
import { RANKING } from "./ranking.js";
import { ITEMS, WEAPON_PROGRESSION, WEAPONS } from "./weapons.js";
import { SFX } from "./sfx.js";
import { CONSUMABLES } from "./consumables.js";
import { MATCH } from "./match.js";
import { TANKS } from "./tanks.js";
import { DECORATIONS, RESOURCES, VIEW, WORLD } from "./world.js";
import { MAP_ASTEROIDS, MAP_EARTH, MAP_SHIP, MAP_STATION } from "./map.js";
import { UI } from "./ui.js";
import { WAVES, ZOMBIES } from "./zombies.js";

export const GAME_CONFIG = {
  WORLD,
  MAP_LAYOUT: {
    EARTH: MAP_EARTH,
    STATION: MAP_STATION,
    SHIP: MAP_SHIP,
    ASTEROIDS: MAP_ASTEROIDS,
  },
  VIEW,
  MATCH,
  TANKS,
  CONSUMABLES,
  PLAYER,
  MECH_SKILLS,
  RANKING,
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
  SFX,
  UI,
  ITEMS,
  SHOP,
  QUESTS,
  PARTY_QUESTS,
} as const;

export type GameConfig = typeof GAME_CONFIG;
