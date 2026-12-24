import { getOpinions, type Opinion } from '@glidr/data';
import { admin, visitor } from './db';

export async function savedOpinion(boardId: string, userId: string): Promise<Opinion | undefined> {
  const opinions = await getOpinions(visitor, { boardId, userId });
  expect(opinions.length).toBeLessThan(2);
  return opinions[0];
}

export async function savedVote(opinionId: string, userId: string): Promise<number | undefined> {
  const [row] = await admin.select<{ vote: number }>('opinion_votes', { select: 'vote', opinion_id: `eq.${opinionId}`, user_id: `eq.${userId}` });
  return row?.vote;
}
