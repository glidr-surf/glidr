import type { Client } from '../client.ts';

export async function deleteAccount(client: Client, userId: string): Promise<void> {
  await client.deleteFiles(await client.listFiles(`profile/${userId}`));
  await client.rpc('delete_account');
}
