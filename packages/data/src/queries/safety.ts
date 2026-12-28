import type { Client } from '../client.ts';

export function reportContent(client: Client, kind: 'board' | 'fin' | 'surfer', id: string, reason: string): Promise<void> {
  return client.rpc('report_content', { p_kind: kind, p_id: id, p_reason: reason });
}

export function setBlocked(client: Client, id: string, blocked: boolean): Promise<void> {
  return client.rpc('set_blocked', { p_id: id, p_blocked: blocked });
}

export function getBlocked(client: Client): Promise<{ id: string; username: string }[]> {
  return client.rpc('blocked_surfers');
}
