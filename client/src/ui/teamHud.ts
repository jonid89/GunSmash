import type { Room } from "@colyseus/sdk";
import { DEFAULT_SKIN_COLOR, GAME_CONFIG, skinTint } from "@zombs/shared";
import { getStateCallbacks } from "../net/colyseus";
import { forEachMap, type PlayerLike } from "../net/schemaMaps";
import { PALETTE, toCss } from "../render/palette";
import { drawAtlasFrame } from "../render/visualRegistry";

type TeamMember = {
  sessionId: string;
  name: string;
  hp: number;
  maxHp: number;
  skin: string;
};

export function startTeamHud(room: Room): void {
  const root = document.getElementById("team-hud");
  if (!(root instanceof HTMLElement)) {
    return;
  }

  const callbacks = getStateCallbacks(room);
  const players = callbacks(room.state).players;
  if (!players) {
    return;
  }

  const paint = (): void => {
    const members = listParty(room);
    if (members.length < 2) {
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
        face.width = 28;
        face.height = 28;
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
        meta.append(name, bar);
        row.append(face, meta);
      }
      root.append(row);
      const name = row.querySelector(".team-name");
      const fill = row.querySelector<HTMLElement>(".team-hp-fill");
      const face = row.querySelector("canvas.team-face");
      if (name) {
        name.textContent = member.name;
      }
      if (fill) {
        const max = Math.max(1, member.maxHp, member.hp);
        const ratio = Math.min(100, Math.max(0, (member.hp / max) * 100));
        fill.style.width = `${ratio}%`;
        fill.style.background = toCss(ratio > 35 ? PALETTE.status.hpGood : PALETTE.status.hpBad);
      }
      if (face instanceof HTMLCanvasElement && face.dataset.skin !== member.skin) {
        face.dataset.skin = member.skin;
        drawAtlasFrame(face, "hero_head.png", 28, skinTint(member.skin));
      }
    }
    for (const row of [...root.querySelectorAll<HTMLElement>("[data-team-id]")]) {
      if (!seen.has(row.dataset.teamId ?? "")) {
        row.remove();
      }
    }
  };

  players.onAdd((player: PlayerLike) => {
    callbacks(player).onChange(paint);
    paint();
  });
  players.onRemove(paint);
  paint();
}

function listParty(room: Room): TeamMember[] {
  const local = room.state.players?.get(room.sessionId) as PlayerLike | undefined;
  const partyId = local?.partyId;
  if (!partyId) {
    return [];
  }
  const members: TeamMember[] = [];
  forEachMap(room.state.players, (player: PlayerLike, sessionId) => {
    if (player.partyId !== partyId) {
      return;
    }
    members.push({
      sessionId,
      name: player.name?.trim() || GAME_CONFIG.PLAYER.DEFAULT_NAME,
      hp: player.hp ?? 0,
      maxHp: player.maxHp ?? GAME_CONFIG.PLAYER.MAX_HP,
      skin: player.skinColor && player.skinColor.length > 0 ? player.skinColor : DEFAULT_SKIN_COLOR,
    });
  });
  members.sort((a, b) => {
    if (a.sessionId === room.sessionId) {
      return -1;
    }
    if (b.sessionId === room.sessionId) {
      return 1;
    }
    return a.name.localeCompare(b.name) || a.sessionId.localeCompare(b.sessionId);
  });
  return members;
}
