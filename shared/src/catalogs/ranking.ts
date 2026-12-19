export type RankingStats = {
  pvpKills?: number;
};

export function rankingScore(stats: RankingStats): number {
  return Math.max(0, Math.floor(stats.pvpKills ?? 0));
}
