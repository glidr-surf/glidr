import type { Client } from '../client.ts';
import type { Shaper } from '../types.ts';

async function findShapers(client: Client, shaperId?: string): Promise<Shaper[]> {
  const [shapers, stats] = await Promise.all([
    client.select<{ id: string; name: string; location: string | null; bio: string | null }>('shapers', {
      select: 'id,name,location,bio',
      status: 'eq.approved',
      id: shaperId && `eq.${shaperId}`,
    }),
    client.select<{ shaper_id: string; board_count: number; avg_rating: number | null; opinion_count: number }>('shaper_stats', {
      select: 'shaper_id,board_count,avg_rating,opinion_count',
      shaper_id: shaperId && `eq.${shaperId}`,
    }),
  ]);
  const statsOf = new Map(stats.map((row) => [row.shaper_id, row]));

  return shapers.map(({ id, name, location, bio }) => ({
    id,
    name,
    location: location ?? undefined,
    bio: bio ?? undefined,
    boardCount: statsOf.get(id)?.board_count ?? 0,
    avgRating: statsOf.get(id)?.avg_rating ?? 0,
    opinionCount: statsOf.get(id)?.opinion_count ?? 0,
  }));
}

export function getShapers(client: Client): Promise<Shaper[]> {
  return findShapers(client);
}

export async function getShaper(client: Client, shaperId: string): Promise<Shaper | null> {
  return (await findShapers(client, shaperId))[0] ?? null;
}
