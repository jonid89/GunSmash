/** Emoji picker plus typed-chat limits. Rebuild shared after edits. */
export const CHAT = {
  /** Whitelist used by the emoji picker and the server. */
  EMOJIS: ["😂", "❤️", "👍", "🔥", "💀", "🎉", "👥"] as const,
  maxLength: 80,
  cooldownMs: 1500,
  logSize: 40,
} as const;
