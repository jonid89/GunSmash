import type { Room } from "@colyseus/sdk";
import { GAME_CONFIG, rankingScore } from "@nomadfort/shared";
import { fieldBind, getStateCallbacks } from "../net/colyseus";
import { forEachMap, listenFields, PLAYER_RANKING_FIELDS, type PlayerLike } from "../net/schemaMaps";

type RankingRow = {
  rank: number;
  sessionId: string;
  name: string;
  score: number;
  self: boolean;
};

export function startRankings(room: Room): void {
  const root = document.getElementById("rankings");
  const list = document.getElementById("rankings-list");
  if (!(root instanceof HTMLElement) || !(list instanceof HTMLElement)) {
    return;
  }

  const callbacks = getStateCallbacks(room);
  const bind = fieldBind(callbacks);
  const players = callbacks(room.state).players;
  if (!players) {
    return;
  }

  const paint = (): void => {
    const rows = listRankings(room);
    if (rows.length === 0) {
      root.hidden = true;
      list.replaceChildren();
      return;
    }
    root.hidden = false;
    const seen = new Set<string>();
    for (const row of rows) {
      seen.add(row.sessionId);
      let item = list.querySelector<HTMLElement>(`[data-rank-id="${row.sessionId}"]`);
      if (!item) {
        item = document.createElement("li");
        item.className = "ranking-row";
        item.dataset.rankId = row.sessionId;
        const rank = document.createElement("span");
        rank.className = "ranking-rank";
        const name = document.createElement("span");
        name.className = "ranking-name";
        const score = document.createElement("span");
        score.className = "ranking-score";
        item.append(rank, name, score);
      }
      list.append(item);
      item.classList.toggle("ranking-row-self", row.self);
      const rank = item.querySelector(".ranking-rank");
      const name = item.querySelector(".ranking-name");
      const score = item.querySelector(".ranking-score");
      if (rank) {
        rank.textContent = `${row.rank}`;
      }
      if (name) {
        name.textContent = row.name;
      }
      if (score) {
        score.textContent = String(row.score);
      }
    }
    for (const item of [...list.querySelectorAll<HTMLElement>("[data-rank-id]")]) {
      if (!seen.has(item.dataset.rankId ?? "")) {
        item.remove();
      }
    }
  };

  players.onAdd((player: PlayerLike) => {
    listenFields(bind, player, PLAYER_RANKING_FIELDS, paint);
    paint();
  });
  const raw = room.state.players as { onAdd?: (cb: (player: PlayerLike) => void) => void } | undefined;
  if (raw && raw !== players) {
    raw.onAdd?.((player: PlayerLike) => {
      listenFields(bind, player, PLAYER_RANKING_FIELDS, paint);
      paint();
    });
  }
  players.onRemove(paint);
  paint();
  window.setInterval(paint, 250);
}

function listRankings(room: Room): RankingRow[] {
  const all: Omit<RankingRow, "rank">[] = [];
  forEachMap(room.state.players, (player: PlayerLike, sessionId) => {
    if (player.isConnected === false) {
      return;
    }
    all.push({
      sessionId,
      name: player.name?.trim() || GAME_CONFIG.PLAYER.DEFAULT_NAME,
      score: rankingScore(player),
      self: sessionId === room.sessionId,
    });
  });
  all.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name) || a.sessionId.localeCompare(b.sessionId));
  const ranked: RankingRow[] = all.map((row, index) => ({ ...row, rank: index + 1 }));
  const maxRows = GAME_CONFIG.RANKING.maxRows;
  const shown = ranked.slice(0, maxRows);
  const self = ranked.find((row) => row.self);
  if (self && !shown.some((row) => row.sessionId === self.sessionId)) {
    shown.pop();
    shown.push(self);
  }
  return shown;
}
