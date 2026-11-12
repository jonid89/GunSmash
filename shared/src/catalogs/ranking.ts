import { GAME_CONFIG } from "../GameConfig.js";

export type RankingStats = {
  lifetimeWoodGathered?: number;
  lifetimeStoneGathered?: number;
  zombiesKilled?: number;
  maxWaveReached?: number;
};

export function rankingScore(stats: RankingStats): number {
  const wood = Math.max(0, Math.floor(stats.lifetimeWoodGathered ?? 0));
  const stone = Math.max(0, Math.floor(stats.lifetimeStoneGathered ?? 0));
  const kills = Math.max(0, Math.floor(stats.zombiesKilled ?? 0));
  const waves = Math.max(0, Math.floor(stats.maxWaveReached ?? 1) - 1);
  const { pointsPerResource, pointsPerKill, pointsPerWaveAfterFirst } = GAME_CONFIG.RANKING;
  return wood * pointsPerResource + stone * pointsPerResource + kills * pointsPerKill + waves * pointsPerWaveAfterFirst;
}
