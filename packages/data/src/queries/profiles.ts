import { sameNameAnyCase, type Client } from '../client.ts';
import type { CreateProfileInput, User } from '../types.ts';
import { imageUrls } from './images.ts';

export async function getProfile(client: Client, userId: string): Promise<User | null> {
  const [[profile], [stats], avatars] = await Promise.all([
    client.select<{ id: string; username: string; height: string | null; weight: string | null; created_at: string }>('profiles', {
      select: 'id,username,height,weight,created_at',
      id: `eq.${userId}`,
    }),
    client.select<{ opinion_count: number; magic_board_count: number; followers_count: number; following_count: number }>('profile_stats', {
      select: 'opinion_count,magic_board_count,followers_count,following_count',
      user_id: `eq.${userId}`,
    }),
    imageUrls(client, 'profile', [userId]),
  ]);
  if (!profile) return null;

  return {
    id: profile.id,
    username: profile.username,
    height: profile.height ?? undefined,
    weight: profile.weight ?? undefined,
    createdAt: profile.created_at,
    avatarUrl: avatars.get(userId)?.[0],
    opinionCount: stats?.opinion_count ?? 0,
    magicBoardCount: stats?.magic_board_count ?? 0,
    followersCount: stats?.followers_count ?? 0,
    followingCount: stats?.following_count ?? 0,
  };
}

export function updateProfile(
  client: Client,
  userId: string,
  changes: { username?: string; height?: string; weight?: string },
): Promise<void> {
  return client.update('profiles', { id: `eq.${userId}` }, changes);
}

export async function isUsernameAvailable(client: Client, username: string): Promise<boolean> {
  const me = (await client.session())?.user.id;
  const taken = await client.select('profiles', {
    select: 'id', username: `imatch.${sameNameAnyCase(username)}`, id: me && `neq.${me}`,
  });
  return taken.length === 0;
}

export async function createProfile(client: Client, { id, username, height, weight }: CreateProfileInput): Promise<void> {
  await client.upsert('profiles', { id, username, height: height ?? null, weight: weight ?? null }, { onConflict: 'id' });
}
