import type { Client } from '../client.ts';
import type { Surfer } from '../types.ts';

export interface SurferRow {
  id: string;
  username: string;
  height: string | null;
  weight: string | null;
}

export function toSurfer({ id, username, height, weight }: SurferRow): Surfer {
  return { id, username, height: height || undefined, weight: weight || undefined };
}

export async function join(client: Client): Promise<{ surfer: Surfer; isNew: boolean }> {
  const row = await client.rpc<SurferRow & { is_new: boolean }>('join_glidr');
  return { surfer: toSurfer(row), isNew: row.is_new };
}

export function updateSurfer(client: Client, id: string, changes: { username?: string; height?: string; weight?: string }): Promise<void> {
  return client.update('profiles', { id: `eq.${id}` }, changes);
}
