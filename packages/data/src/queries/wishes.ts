import type { Client } from '../client.ts';

export function wish(client: Client, userId: string, boardId: string): Promise<void> {
  return client.upsert('wishes', { user_id: userId, board_id: boardId }, { onConflict: 'user_id,board_id', ignoreDuplicates: true });
}

export function unwish(client: Client, userId: string, boardId: string): Promise<void> {
  return client.delete('wishes', { user_id: `eq.${userId}`, board_id: `eq.${boardId}` });
}
