import type { Client } from '../client.ts';

export interface LandingStats {
  totalOpinions: number;
  totalShapers: number;
  magicBoards: number;
}

export async function getLandingStats(client: Client): Promise<LandingStats> {
  const [stats] = await client.rpc<{ total_opinions: number; total_shapers: number; magic_boards: number }[]>('landing_stats');
  return { totalOpinions: stats.total_opinions, totalShapers: stats.total_shapers, magicBoards: stats.magic_boards };
}
