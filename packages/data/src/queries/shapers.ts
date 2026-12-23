import { RequestError, sameNameAnyCase, type Client } from '../client.ts';
import type { Shaper, SubmitShaperInput, VibeTag } from '../types.ts';

async function findShapers(client: Client, shaperId?: string): Promise<Shaper[]> {
  const [shapers, stats, logos] = await Promise.all([
    client.select<{ id: string; name: string; location: string | null; bio: string | null }>('shapers', {
      select: 'id,name,location,bio',
      status: 'eq.approved',
      id: shaperId && `eq.${shaperId}`,
    }),
    client.select<{ shaper_id: string; board_count: number; avg_rating: number | null; opinion_count: number; top_vibe_tag: VibeTag | null }>('shaper_stats', {
      select: 'shaper_id,board_count,avg_rating,opinion_count,top_vibe_tag',
      shaper_id: shaperId && `eq.${shaperId}`,
    }),
    client.select<{ id: string; owner_id: string; path: string }>('images', {
      select: 'id,owner_id,path',
      owner_type: 'eq.shaper',
      owner_id: shaperId && `eq.${shaperId}`,
    }),
  ]);
  const statsOf = new Map(stats.map((row) => [row.shaper_id, row]));
  const logoOf = new Map(logos.map((logo) => [logo.owner_id, `${client.fileUrl(logo.path)}?v=${logo.id}`]));

  return shapers.map(({ id, name, location, bio }) => ({
    id,
    name,
    location: location ?? undefined,
    bio: bio ?? undefined,
    logoUrl: logoOf.get(id),
    boardCount: statsOf.get(id)?.board_count ?? 0,
    avgRating: statsOf.get(id)?.avg_rating ?? 0,
    opinionCount: statsOf.get(id)?.opinion_count ?? 0,
    topVibeTag: statsOf.get(id)?.top_vibe_tag ?? undefined,
  }));
}

export function getShapers(client: Client): Promise<Shaper[]> {
  return findShapers(client);
}

export async function getShaper(client: Client, shaperId: string): Promise<Shaper | null> {
  return (await findShapers(client, shaperId))[0] ?? null;
}

export async function submitShaper(client: Client, { name, location, bio }: SubmitShaperInput): Promise<string> {
  try {
    const row = { name, location: location ?? null, bio: bio ?? null, status: 'approved' };
    return (await client.insert<{ id: string }>('shapers', row, 'id')).id;
  } catch (error) {
    if (!(error instanceof RequestError && error.code === '23505')) throw error;
    const [existing] = await client.select<{ id: string }>('shapers', { select: 'id', name: `imatch.${sameNameAnyCase(name)}` });
    if (!existing) throw error;
    return existing.id;
  }
}
