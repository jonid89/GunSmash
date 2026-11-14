import type { Room } from "@colyseus/sdk";
import {
  DEFAULT_BODY_ARMOR,
  DEFAULT_HELMET_ARMOR,
  DEFAULT_SHIRT_COLOR,
  DEFAULT_SKIN_COLOR,
  GAME_CONFIG,
  bodyArmorFrame,
  helmetArmorFrame,
  shirtTint,
  skinTint,
} from "@nomadfort/shared";
import { fieldBind, getStateCallbacks } from "../net/colyseus";
import { forEachMap, listenFields, PLAYER_TEAM_FIELDS, type PlayerLike } from "../net/schemaMaps";
import { PALETTE, toCss } from "../render/palette";
import { drawHeroAvatar } from "../render/visualRegistry";

type TeamMember = {
  sessionId: string;
  name: string;
  hp: number;
  maxHp: number;
  skin: string;
  shirt: string;
  bodyArmor: string;
  helmetArmor: string;
  kills: number;
};

export function startTeamHud(room: Room): void {
  const root = document.getElementById("team-hud");
  if (!(root instanceof HTMLElement)) {
    return;
  }

  const callbacks = getStateCallbacks(room);
  const bind = fieldBind(callbacks);
  const players = callbacks(room.state).players;
  if (!players) {
    return;
  }

  const paint = (): void => {
    const members = listParty(room);
    if (members.length === 0) {
      root.hidden = true;
      root.replaceChildren();
      return;
    }
    root.hidden = false;
    const seen = new Set<string>();
    for (const member of members) {
      seen.add(member.sessionId);
      let row = root.querySelector<HTMLElement>(`[data-team-id="${member.sessionId}"]`);
      if (!row) {
        row = document.createElement("div");
        row.className = "team-row";
        row.dataset.teamId = member.sessionId;
        const face = document.createElement("canvas");
        face.className = "team-face";
        face.width = 20;
        face.height = 20;
        face.setAttribute("aria-hidden", "true");
        const meta = document.createElement("div");
        meta.className = "team-meta";
        const name = document.createElement("div");
        name.className = "team-name";
        const bar = document.createElement("div");
        bar.className = "team-hp";
        const fill = document.createElement("div");
        fill.className = "team-hp-fill";
        bar.append(fill);
        const kills = document.createElement("div");
        kills.className = "team-kills";
        meta.append(name, bar);
        row.append(face, meta, kills);
      }
      root.append(row);
      const name = row.querySelector(".team-name");
      const fill = row.querySelector<HTMLElement>(".team-hp-fill");
      const face = row.querySelector("canvas.team-face");
      const kills = row.querySelector(".team-kills");
      if (name) {
        name.textContent = member.name;
      }
      if (kills) {
        kills.textContent = `🧟‍♂️ ${member.kills}`;
      }
      if (fill) {
        const max = Math.max(1, member.maxHp, member.hp);
        const ratio = Math.min(100, Math.max(0, (member.hp / max) * 100));
        fill.style.width = `${ratio}%`;
        fill.style.background = toCss(ratio > 35 ? PALETTE.status.hpGood : PALETTE.status.hpBad);
      }
      const lookKey = `${member.skin}|${member.shirt}|${member.bodyArmor}|${member.helmetArmor}`;
      if (face instanceof HTMLCanvasElement && face.dataset.look !== lookKey) {
        face.dataset.look = lookKey;
        drawHeroAvatar(
          face,
          20,
          skinTint(member.skin),
          shirtTint(member.shirt),
          bodyArmorFrame(member.bodyArmor),
          helmetArmorFrame(member.helmetArmor),
        );
      }
    }
    for (const row of [...root.querySelectorAll<HTMLElement>("[data-team-id]")]) {
      if (!seen.has(row.dataset.teamId ?? "")) {
        row.remove();
      }
    }
  };

  players.onAdd((player: PlayerLike) => {
    listenFields(bind, player, PLAYER_TEAM_FIELDS, paint);
    paint();
  });
  const raw = room.state.players as { onAdd?: (cb: (player: PlayerLike) => void) => void } | undefined;
  if (raw && raw !== players) {
    raw.onAdd?.((player: PlayerLike) => {
      listenFields(bind, player, PLAYER_TEAM_FIELDS, paint);
      paint();
    });
  }
  players.onRemove(paint);
  paint();
  window.setInterval(paint, 250);
}

function listParty(room: Room): TeamMember[] {
  const local = room.state.players?.get(room.sessionId) as PlayerLike | undefined;
  const partyId = local?.partyId;
  if (!partyId) {
    return [];
  }
  const members: TeamMember[] = [];
  forEachMap(room.state.players, (player: PlayerLike, sessionId) => {
    if (player.partyId !== partyId || sessionId === room.sessionId) {
      return;
    }
    members.push({
      sessionId,
      name: player.name?.trim() || GAME_CONFIG.PLAYER.DEFAULT_NAME,
      hp: player.hp ?? 0,
      maxHp: player.maxHp ?? GAME_CONFIG.PLAYER.MAX_HP,
      skin: player.skinColor && player.skinColor.length > 0 ? player.skinColor : DEFAULT_SKIN_COLOR,
      shirt: player.shirtColor && player.shirtColor.length > 0 ? player.shirtColor : DEFAULT_SHIRT_COLOR,
      bodyArmor: player.bodyArmor && player.bodyArmor.length > 0 ? player.bodyArmor : DEFAULT_BODY_ARMOR,
      helmetArmor: player.helmetArmor && player.helmetArmor.length > 0 ? player.helmetArmor : DEFAULT_HELMET_ARMOR,
      kills: Math.max(0, Math.round(player.zombiesKilled ?? 0)),
    });
  });
  members.sort((a, b) => a.name.localeCompare(b.name) || a.sessionId.localeCompare(b.sessionId));
  return members;
}
