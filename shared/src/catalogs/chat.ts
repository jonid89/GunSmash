import { GAME_CONFIG } from "../GameConfig.js";

export type ChatScope = "room" | "party";

const LINK_RE = /(?:https?:\/\/|www\.|discord\.gg\/|t\.me\/)\S+/gi;
const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const BLOCKED = [
  "nigger",
  "nigga",
  "faggot",
  "retard",
  "cunt",
  "fuck",
  "shit",
  "bitch",
  "whore",
  "slut",
];

export function isChatScope(value: unknown): value is ChatScope {
  return value === "room" || value === "party";
}

export function sanitizeChatText(raw: unknown): string | undefined {
  if (typeof raw !== "string") {
    return undefined;
  }
  let text = raw.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
  if (!text) {
    return undefined;
  }
  text = text.slice(0, GAME_CONFIG.CHAT.maxLength);
  text = text.replace(LINK_RE, "[link]").replace(EMAIL_RE, "[link]");
  for (const word of BLOCKED) {
    text = text.replace(new RegExp(`\\b${word}\\w*\\b`, "gi"), "***");
  }
  text = text.replace(/\s+/g, " ").trim();
  return text.length > 0 ? text : undefined;
}
