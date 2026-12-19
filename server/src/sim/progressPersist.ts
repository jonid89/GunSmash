import { ARMOR_LEATHER, DEFAULT_BODY_ARMOR, DEFAULT_HELMET_ARMOR, GAME_CONFIG, isArmorStyleId, isGemArmorStyle, type ArmorStyleId } from "@gunsmash/shared";
import type { Player } from "../state/Player.js";
import { clerkClientFor } from "./clerkClient.js";

const SAVE_DEBOUNCE_MS = 800;
const UINT32_MAX = 0xffffffff;
const PROGRESS_KEY = "gunSmashProgress";
const LEGACY_PROGRESS_KEY = "zombsProgress";

type SavedProgress = {
  gems: number;
  swordUnlocked: boolean;
  bowUnlocked: boolean;
  hammerUnlocked: boolean;
  fireballUnlocked: boolean;
  spearUnlocked: boolean;
  staffUnlocked: boolean;
  armorUnlocked: boolean;
  goldArmorUnlocked?: boolean;
  bodyArmor?: ArmorStyleId;
  helmetArmor?: ArmorStyleId;
};

const saveTimers = new Map<string, ReturnType<typeof setTimeout>>();
const pendingPlayers = new Map<string, Player>();

export function applySavedProgress(player: Player, raw: unknown): void {
  const saved = parseProgress(raw);
  if (!saved) {
    return;
  }
  player.gems = Math.min(UINT32_MAX, Math.max(finite(player.gems), saved.gems));
  player.swordUnlocked = player.swordUnlocked || saved.swordUnlocked;
  player.bowUnlocked = player.bowUnlocked || saved.bowUnlocked;
  player.hammerUnlocked = player.hammerUnlocked || saved.hammerUnlocked;
  player.fireballUnlocked = player.fireballUnlocked || saved.fireballUnlocked;
  player.spearUnlocked = player.spearUnlocked || saved.spearUnlocked;
  player.staffUnlocked = player.staffUnlocked || saved.staffUnlocked;
  if (saved.armorUnlocked && !player.armorUnlocked) {
    const boost = GAME_CONFIG.SHOP.armor.maxHp;
    player.armorUnlocked = true;
    player.maxHp = Math.min(65535, (player.maxHp || GAME_CONFIG.PLAYER.MAX_HP) + boost);
    player.hp = Math.min(player.maxHp, player.hp + boost);
  }
  if (saved.goldArmorUnlocked) {
    player.goldArmorUnlocked = true;
  }
  if (saved.armorUnlocked) {
    player.armorUnlocked = true;
    if (saved.bodyArmor !== undefined || saved.helmetArmor !== undefined) {
      if (saved.bodyArmor !== undefined && (!isGemArmorStyle(saved.bodyArmor) || player.goldArmorUnlocked)) {
        player.bodyArmor = saved.bodyArmor;
      }
      if (saved.helmetArmor !== undefined && (!isGemArmorStyle(saved.helmetArmor) || player.goldArmorUnlocked)) {
        player.helmetArmor = saved.helmetArmor;
      }
    } else {
      player.bodyArmor = ARMOR_LEATHER;
      player.helmetArmor = ARMOR_LEATHER;
    }
  }
}

export function queueSaveAccountProgress(player: Player | undefined, userId: string | undefined): void {
  if (!player || !userId) {
    return;
  }
  pendingPlayers.set(userId, player);
  const previous = saveTimers.get(userId);
  if (previous) {
    clearTimeout(previous);
  }
  saveTimers.set(
    userId,
    setTimeout(() => {
      saveTimers.delete(userId);
      const next = pendingPlayers.get(userId);
      pendingPlayers.delete(userId);
      if (next) {
        void writeAccountProgress(next, userId, false);
      }
    }, SAVE_DEBOUNCE_MS),
  );
}

export function flushSaveAccountProgress(player: Player | undefined, userId: string | undefined): void {
  if (!userId) {
    return;
  }
  const timer = saveTimers.get(userId);
  if (timer) {
    clearTimeout(timer);
    saveTimers.delete(userId);
  }
  pendingPlayers.delete(userId);
  if (player) {
    void writeAccountProgress(player, userId, false);
  }
}

export async function syncAccountProgress(player: Player, userId: string): Promise<void> {
  const client = clerkClientFor();
  if (!client) {
    return;
  }
  try {
    const user = await client.users.getUser(userId);
    const meta = user.privateMetadata as Record<string, unknown>;
    if (meta.claimedSignupBonus === true) {
      player.questSignupBonus = 1;
    }
    applySavedProgress(player, meta[PROGRESS_KEY] ?? meta[LEGACY_PROGRESS_KEY]);
    await writeAccountProgress(player, userId, Boolean(meta[LEGACY_PROGRESS_KEY]));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn("auth, progress sync fail", userId, message);
  }
}

async function writeAccountProgress(
  player: Player,
  userId: string,
  clearLegacyKey: boolean,
): Promise<void> {
  const client = clerkClientFor();
  if (!client) {
    return;
  }
  try {
    await client.users.updateUserMetadata(userId, {
      privateMetadata: {
        [PROGRESS_KEY]: snapshotProgress(player),
        ...(clearLegacyKey ? { [LEGACY_PROGRESS_KEY]: null } : {}),
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn("auth, progress save fail", userId, message);
  }
}

function snapshotProgress(player: Player): SavedProgress {
  return {
    gems: finite(player.gems),
    swordUnlocked: Boolean(player.swordUnlocked),
    bowUnlocked: Boolean(player.bowUnlocked),
    hammerUnlocked: Boolean(player.hammerUnlocked),
    fireballUnlocked: Boolean(player.fireballUnlocked),
    spearUnlocked: Boolean(player.spearUnlocked),
    staffUnlocked: Boolean(player.staffUnlocked),
    armorUnlocked: Boolean(player.armorUnlocked),
    goldArmorUnlocked: Boolean(player.goldArmorUnlocked),
    bodyArmor: isArmorStyleId(player.bodyArmor) ? player.bodyArmor : DEFAULT_BODY_ARMOR,
    helmetArmor: isArmorStyleId(player.helmetArmor) ? player.helmetArmor : DEFAULT_HELMET_ARMOR,
  };
}

function parseProgress(raw: unknown): SavedProgress | undefined {
  if (!raw || typeof raw !== "object") {
    return undefined;
  }
  const data = raw as Record<string, unknown>;
  return {
    gems: Math.min(UINT32_MAX, Math.max(0, finite(data.gems))),
    swordUnlocked: Boolean(data.swordUnlocked),
    bowUnlocked: Boolean(data.bowUnlocked),
    hammerUnlocked: Boolean(data.hammerUnlocked),
    fireballUnlocked: Boolean(data.fireballUnlocked),
    spearUnlocked: Boolean(data.spearUnlocked),
    staffUnlocked: Boolean(data.staffUnlocked),
    armorUnlocked: Boolean(data.armorUnlocked),
    goldArmorUnlocked: Boolean(data.goldArmorUnlocked),
    ...(typeof data.bodyArmor === "string" && isArmorStyleId(data.bodyArmor) ? { bodyArmor: data.bodyArmor } : {}),
    ...(typeof data.helmetArmor === "string" && isArmorStyleId(data.helmetArmor) ? { helmetArmor: data.helmetArmor } : {}),
  };
}

function finite(value: unknown): number {
  return Number.isFinite(value) ? Math.floor(Number(value)) : 0;
}
