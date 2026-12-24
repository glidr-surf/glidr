import type { Client } from '../client.ts';
import type { Opinion, SubmitOpinionInput } from '../types.ts';
import { opinionPhotos, removePhoto } from './images.ts';

interface OpinionRow {
  id: string;
  board_id: string;
  user_id: string;
  text: string | null;
  created_at: string;
  profiles: { username: string; height: string | null; weight: string | null };
  opinion_scores: { criterion: string; value: number }[];
  opinion_tags: { tag_type: string; value: string }[];
  opinion_vote_counts: { upvotes: number; downvotes: number }[];
}

export async function getOpinions(
  client: Client,
  options: { boardId?: string; userId?: string; limit?: number },
): Promise<Opinion[]> {
  const rows = await client.select<OpinionRow>('opinions', {
    select:
      'id,board_id,user_id,text,created_at,profiles!inner(username,height,weight),' +
      'opinion_scores(criterion,value),opinion_tags(tag_type,value),opinion_vote_counts(upvotes,downvotes)',
    board_id: options.boardId && `eq.${options.boardId}`,
    user_id: options.userId && `eq.${options.userId}`,
    order: 'created_at.desc',
    limit: options.limit,
  });
  const photos = await opinionPhotos(client, rows.map(({ id }) => id));

  return rows.map((row) => {
    const tags: Record<string, string[]> = {};
    for (const { tag_type, value } of row.opinion_tags) (tags[tag_type] ??= []).push(value);
    const [votes] = row.opinion_vote_counts;
    return {
      id: row.id,
      boardId: row.board_id,
      userId: row.user_id,
      username: row.profiles.username,
      userHeight: row.profiles.height ?? undefined,
      userWeight: row.profiles.weight ?? undefined,
      text: row.text ?? undefined,
      scores: Object.fromEntries(row.opinion_scores.map(({ criterion, value }) => [criterion, value])),
      tags,
      upvotes: votes?.upvotes ?? 0,
      downvotes: votes?.downvotes ?? 0,
      createdAt: row.created_at,
      photo: photos.get(row.id),
    };
  });
}

export function submitOpinion(client: Client, input: SubmitOpinionInput): Promise<string> {
  return client.rpc('save_opinion', {
    p_board_id: input.boardId,
    p_text: input.text ?? null,
    p_scores: input.scores,
    p_tags: input.tags,
  });
}

export function voteOnOpinion(client: Client, userId: string, opinionId: string, vote: 1 | -1 | 0): Promise<void> {
  if (vote === 0) return client.delete('opinion_votes', { opinion_id: `eq.${opinionId}`, user_id: `eq.${userId}` });
  return client.upsert('opinion_votes', { opinion_id: opinionId, user_id: userId, vote }, { onConflict: 'opinion_id,user_id' });
}

export async function getVotes(client: Client, userId: string, opinionIds: string[]): Promise<Record<string, 1 | -1>> {
  if (opinionIds.length === 0) return {};
  const rows = await client.select<{ opinion_id: string; vote: 1 | -1 }>('opinion_votes', {
    select: 'opinion_id,vote', user_id: `eq.${userId}`, opinion_id: `in.(${opinionIds.join(',')})`,
  });
  return Object.fromEntries(rows.map(({ opinion_id, vote }) => [opinion_id, vote]));
}

export async function deleteOpinion(client: Client, opinionId: string): Promise<void> {
  await removePhoto(client, opinionId);
  await client.delete('opinions', { id: `eq.${opinionId}` });
}
