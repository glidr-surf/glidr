import type { Client } from '../client.ts';

export function follow(client: Client, followerId: string, followingId: string): Promise<void> {
  return client.upsert(
    'follows',
    { follower_id: followerId, following_id: followingId },
    { onConflict: 'follower_id,following_id', ignoreDuplicates: true },
  );
}

export async function getFollowing(client: Client, userId: string): Promise<string[]> {
  const rows = await client.select<{ following_id: string }>('follows', { select: 'following_id', follower_id: `eq.${userId}` });
  return rows.map(({ following_id }) => following_id);
}

export function unfollow(client: Client, followerId: string, followingId: string): Promise<void> {
  return client.delete('follows', { follower_id: `eq.${followerId}`, following_id: `eq.${followingId}` });
}
