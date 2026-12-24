import type { Client } from '../client.ts';
import { removePhoto } from './images.ts';

export async function deleteAccount(client: Client, userId: string): Promise<void> {
  await client.deleteFiles(await client.listFiles(`profile/${userId}`));
  const opinions = await client.select<{ id: string }>('opinions', { select: 'id', user_id: `eq.${userId}` });
  for (const { id } of opinions) await removePhoto(client, id);
  await client.rpc('delete_account');
}
