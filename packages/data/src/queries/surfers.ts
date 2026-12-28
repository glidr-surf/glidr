import type { Client } from '../client.ts';
import type { Surfer } from '../types.ts';

export interface SurferRow {
  id: string;
  username: string;
  height: string | null;
  weight: string | null;
  share_size?: boolean;
}

export function toSurfer({ id, username, height, weight, share_size }: SurferRow): Surfer {
  return { id, username, height: height || undefined, weight: weight || undefined, shareSize: share_size };
}

export async function join(client: Client): Promise<{ surfer: Surfer; isNew: boolean }> {
  const row = await client.rpc<SurferRow & { is_new: boolean }>('join_glidr');
  return { surfer: toSurfer(row), isNew: row.is_new };
}

export function updateSurfer(client: Client, id: string, { username, height, weight, shareSize }: Partial<Omit<Surfer, 'id'>>): Promise<void> {
  return client.update('profiles', { id: `eq.${id}` }, { username, height, weight, share_size: shareSize });
}
