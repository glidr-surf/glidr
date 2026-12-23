import type { Client } from '../client.ts';

export function follow(client: Client, followerId: string, followingId: string): Promise<void> {
  return client.upsert(
    'follows',
    { follower_id: followerId, following_id: followingId },
    { onConflict: 'follower_id,following_id', ignoreDuplicates: true },
  );
}

export function unfollow(client: Client, followerId: string, followingId: string): Promise<void> {
  return client.delete('follows', { follower_id: `eq.${followerId}`, following_id: `eq.${followingId}` });
}
