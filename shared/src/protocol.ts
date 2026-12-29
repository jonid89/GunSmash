import type { BuildingType } from "./catalogs/buildings.js";
import type { WeaponType } from "./catalogs/weapons.js";
import { CHAT } from "./config/chat.js";

export const ROOM_NAME = "game";

export const MESSAGE = {
  INPUT: "input",
  SHOT: "shot",
  TOWER_SHOT: "tower_shot",
  SWORD_SWING: "sword_swing",
  COLLECT_VFX: "collect_vfx",
  PUKE_SHOT: "puke_shot",
  ZOMBIE_ATTACK: "zombie_attack",
  BOOMER_FUSE: "boomer_fuse",
  BOOMER_EXPLODE: "boomer_explode",
  BASE_DESTROYED: "base_destroyed",
  PLAYER_DEAD: "player_dead",
  BUILDING_REMOVED: "building_removed",
  CHEAT: "cheat",
  BUY_ITEM: "buy_item",
  UPGRADE_WEAPON: "upgrade_weapon",
  SET_LOOKS: "set_looks",
  SET_MECH: "set_mech",
  TOGGLE_TANKS: "toggle_tanks",
  CLAIM_QUEST: "claim_quest",
  CLAIM_PARTY_QUEST: "claim_party_quest",
  AUTHENTICATE: "authenticate",
  NEEDS_LOGIN: "needs_login",
  AUTH_ADMIN: "auth_admin",
  AUTH_ADMIN_OK: "auth_admin_ok",
  CHEAT_HEAL: "cheat_heal",
  KICK: "kick",
  KICKED: "kicked",
  LEAVE: "leave",
  EMOJI: "emoji",
  CHAT: "chat",
} as const;

/** WebSocket close code when an admin removes a player from the room. */
export const CLOSE_KICKED = 4001;

export type MessageType = (typeof MESSAGE)[keyof typeof MESSAGE];

export const INPUT_BITS = {
  FIRE: 1 << 0,
  HARVEST: 1 << 1,
  INTERACT: 1 << 2,
} as const;

export type BuildIntent = {
  type: BuildingType;
  x: number;
  y: number;
};

export type SellIntent = {
  x: number;
  y: number;
};

export type UpgradeIntent = {
  x: number;
  y: number;
};

export type PlayerInput = {
  seq: number;
  moveX: number;
  moveY: number;
  aim: number;
  isShooting: boolean;
  isHarvesting: boolean;
  isMelee: boolean;
  isUsingPotion: boolean;
  weapon: WeaponType | "potion";
  bits: number;
  buildIntent?: BuildIntent;
  sellIntent?: SellIntent;
  upgradeIntent?: UpgradeIntent;
};

export const ResourceType = {
  WOOD: "wood",
  STONE: "stone",
} as const;

export type ResourceType = (typeof ResourceType)[keyof typeof ResourceType];

export type ShotEvent = {
  sessionId: string;
  x: number;
  y: number;
  aim: number;
  endX: number;
  endY: number;
  weapon: "automaticRifle" | "bazooka" | "sniper" | "tank";
  chain?: { x: number; y: number }[];
};

export type TowerShotEvent = {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  type: string;
  buildingId: string;
};

export type SwordSwingEvent = {
  sessionId: string;
  x: number;
  y: number;
  aim: number;
  weapon: "pickaxe" | "beamSaber" | "hammer" | "spear" | "potion";
  repaired?: boolean;
};

export type CollectVfxEvent = {
  sessionId: string;
  x: number;
  y: number;
  resource: "wood" | "stone";
};

export type PukeShotEvent = {
  x: number;
  y: number;
  endX: number;
  endY: number;
  aim: number;
  zombieId: string;
  fx?: "puke" | "fireball";
};

export type ZombieAttackEvent = {
  id: string;
  x: number;
  y: number;
  type: number;
};

export type BoomerFuseEvent = {
  id: string;
  x: number;
  y: number;
};

export type BoomerExplodeEvent = {
  x: number;
  y: number;
  radius: number;
};

export type PlayerDeadEvent = {
  sessionId: string;
  x: number;
  y: number;
  killerSessionId?: string;
  killerName?: string;
  victimName?: string;
  weapon?: string;
};

export type BuildingRemovedEvent = {
  reason: "sold" | "destroyed";
  x: number;
  y: number;
  sessionId?: string;
};

export type CheatPayload = {
  command: string;
  value?: string;
  args?: string[];
};

export type BuyItemPayload = {
  item: string;
};

export type UpgradeWeaponPayload = {
  weapon: string;
};

export type SetLooksPayload = {
  skin?: string;
  shirt?: string;
  helmet?: string;
  body?: string;
};

export type AuthenticatePayload = {
  token: string;
};

export type ClaimQuestPayload = {
  quest: string;
};

export type ClaimPartyQuestPayload = {
  quest: string;
};

export type AuthAdminPayload = {
  secret: string;
};

export type KickPayload = {
  sessionId: string;
};

export const EMOJI_CHAT = CHAT.EMOJIS;

export type EmojiChatId = (typeof EMOJI_CHAT)[number];

export type EmojiPayload = {
  emoji: string;
};

export type EmojiEvent = {
  sessionId: string;
  emoji: string;
};

export type ChatScope = "room" | "party";

export type ChatPayload = {
  text: string;
  scope: ChatScope;
};

export type ChatEvent = {
  sessionId: string;
  name: string;
  text: string;
  scope: ChatScope;
};
