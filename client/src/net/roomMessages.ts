import { GAME_CONFIG, MESSAGE, weaponDisplayName } from "@gunsmash/shared";
import type { Room } from "@colyseus/sdk";
import type { Container } from "pixi.js";
import { playOwned, playWorld, SFX } from "../audio";
import { listenForBaseDestroyed } from "../render/baseDestroyed";
import { listenForShots } from "../render/shotVfx";
import { findPlayerView, playPlayerDeath, showPlayerEmoji } from "../render/views/PlayerView";
import { addLog } from "../ui/eventLog";
import type { PlayerLike } from "./schemaMaps";

export function bindRoomMessages(
  room: Room,
  fx: Container,
  ui: Container,
  getViewSize: () => { width: number; height: number },
): void {
  listenForShots(room, fx);
  room.onMessage(MESSAGE.EMOJI, (payload: { sessionId?: string; emoji?: string }) => {
    if (payload?.sessionId && payload.emoji) {
      showPlayerEmoji(payload.sessionId, payload.emoji);
    }
  });
  room.onMessage(
    MESSAGE.BUILDING_REMOVED,
    (payload: { reason?: string; x?: number; y?: number; sessionId?: string }) => {
      if (payload?.reason !== "sold" && payload?.reason !== "destroyed") {
        return;
      }
      const x = payload.x ?? 0;
      const y = payload.y ?? 0;
      if (payload.reason === "sold") {
        playOwned(SFX.buildingDestroyedSold, payload.sessionId, room.sessionId, x, y);
        return;
      }
      playWorld(SFX.buildingDestroyedSold, x, y);
    },
  );
  room.onMessage(
    MESSAGE.PLAYER_DEAD,
    (payload: {
      sessionId?: string;
      x?: number;
      y?: number;
      killerSessionId?: string;
      killerName?: string;
      victimName?: string;
      weapon?: string;
    }) => {
      const sessionId = payload?.sessionId;
      if (!sessionId) {
        return;
      }
      const view = findPlayerView(sessionId);
      if (view) {
        const x = typeof payload.x === "number" ? payload.x : view.x;
        const y = typeof payload.y === "number" ? payload.y : view.y;
        playPlayerDeath(view, fx, x, y);
      }
      const player = room.state.players.get(sessionId) as PlayerLike | undefined;
      const victim = payload.victimName?.trim() || player?.name?.trim() || GAME_CONFIG.PLAYER.DEFAULT_NAME;
      const killerId = payload.killerSessionId?.trim() ?? "";
      if (killerId) {
        const killer =
          payload.killerName?.trim() ||
          (room.state.players.get(killerId) as PlayerLike | undefined)?.name?.trim() ||
          GAME_CONFIG.PLAYER.DEFAULT_NAME;
        addLog(`kill, ${killer} [${weaponDisplayName(payload.weapon)}] ${victim}`);
      }
      addLog(
        `death, PlayerId: ${sessionId}, Local: ${sessionId === room.sessionId}, ${formatDeathStats(player)}`,
      );
    },
  );
  listenForBaseDestroyed(room, ui, getViewSize);
}

function formatDeathStats(player: PlayerLike | undefined): string {
  const wood = player?.wood ?? 0;
  const stone = player?.stone ?? 0;
  const gold = player?.gold ?? 0;
  const gems = player?.gems ?? 0;
  const kills = player?.zombiesKilled ?? 0;
  const maxHp = player?.maxHp ?? 0;
  const sword = Boolean(player?.swordUnlocked);
  const bow = Boolean(player?.bowUnlocked);
  const hammer = Boolean(player?.hammerUnlocked);
  const fireball = Boolean(player?.fireballUnlocked);
  const spear = Boolean(player?.spearUnlocked);
  const staff = Boolean(player?.staffUnlocked);
  const armor = Boolean(player?.armorUnlocked);
  return `Wood: ${wood}, Stone: ${stone}, Gold: ${gold}, Gems: ${gems}, Kills: ${kills}, MaxHp: ${maxHp}, Bow: ${bow}, Sword: ${sword}, Hammer: ${hammer}, Fireball: ${fireball}, Spear: ${spear}, Staff: ${staff}, Armor: ${armor}`;
}
