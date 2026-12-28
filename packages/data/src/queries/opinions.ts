import type { Client } from '../client.ts';
import type { Ink, Opinion, Owned, SubmitOpinionInput } from '../types.ts';
import { removePhoto } from './images.ts';

export interface OpinionRow {
  id: string;
  board_id: string;
  user_id: string;
  username: string;
  height: string | null;
  weight: string | null;
  text: string | null;
  scores: Record<string, number>;
  tags: Record<string, string[]>;
  votes: number;
  my_vote: 1 | -1 | 0;
  photo: { id: string; path: string; ink: Ink } | null;
  fin: Opinion['fin'] | null;
  owned: Owned;
  is_mine: boolean;
  is_my_size: boolean;
  is_followed: boolean;
  created_at: string;
}

export function toOpinion(client: Client, row: OpinionRow): Opinion {
  return {
    id: row.id,
    boardId: row.board_id,
    userId: row.user_id,
    username: row.username,
    height: row.height || undefined,
    weight: row.weight || undefined,
    text: row.text ?? undefined,
    scores: row.scores,
    tags: row.tags,
    votes: row.votes,
    myVote: row.my_vote,
    photo: row.photo ? { url: `${client.fileUrl(row.photo.path)}?v=${row.photo.id}`, ink: row.photo.ink } : undefined,
    fin: row.fin ?? undefined,
    owned: row.owned,
    isMine: row.is_mine,
    isMySize: row.is_my_size,
    isFollowed: row.is_followed,
    createdAt: row.created_at,
  };
}

export async function getOpinions(client: Client, options: { boardId?: string; userId?: string; limit?: number } = {}): Promise<Opinion[]> {
  const rows = await client.read<OpinionRow[]>('opinion_cards', {
    p_board_id: options.boardId, p_user_id: options.userId, order: 'created_at.desc,id', limit: options.limit,
  });
  return rows.map((row) => toOpinion(client, row));
}

export function submitOpinion(client: Client, input: SubmitOpinionInput): Promise<string> {
  return client.rpc('save_opinion', {
    p_board_id: input.boardId,
    p_text: input.text ?? null,
    p_scores: input.scores,
    p_tags: input.tags,
    p_keep_rest: input.keepRest ?? false,
    p_owned: input.owned ?? null,
  });
}

export function setOwned(client: Client, opinionId: string, owned: Owned): Promise<void> {
  return client.update('opinions', { id: `eq.${opinionId}` }, { owned });
}

export function voteOnOpinion(client: Client, userId: string, opinionId: string, vote: 1 | -1 | 0): Promise<void> {
  if (vote === 0) return client.delete('opinion_votes', { opinion_id: `eq.${opinionId}`, user_id: `eq.${userId}` });
  return client.upsert('opinion_votes', { opinion_id: opinionId, user_id: userId, vote }, { onConflict: 'opinion_id,user_id' });
}

export async function deleteOpinion(client: Client, opinionId: string): Promise<void> {
  await removePhoto(client, opinionId);
  await client.delete('opinions', { id: `eq.${opinionId}` });
}
