import { admin } from './db';

interface SavedOpinion {
  id: string;
  text: string | null;
  opinion_scores: { criterion: string; value: number }[];
  opinion_tags: { tag_type: string; value: string }[];
}

export function fetchUserOpinion(boardId: string, userId: string): Promise<SavedOpinion[]> {
  return admin.select('opinions', {
    select: 'id,text,opinion_scores(criterion,value),opinion_tags(tag_type,value)',
    board_id: `eq.${boardId}`,
    user_id: `eq.${userId}`,
  });
}

export async function fetchUserVote(opinionId: string, userId: string) {
  const [vote] = await admin.select<{ vote: number; user_id: string; opinion_id: string }>('opinion_votes', {
    select: 'vote,user_id,opinion_id', opinion_id: `eq.${opinionId}`, user_id: `eq.${userId}`,
  });
  return vote;
}
