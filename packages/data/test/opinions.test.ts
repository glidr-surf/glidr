import { describe, it, expect } from 'vitest';
import { getOpinions, submitOpinion } from '../src/queries/opinions';
import { createProfile } from '../src/queries/profiles';
import { anonClient, createTestUser } from './helpers';

const BOARD = '20000000-0000-0000-0000-000000000001';

async function surfer() {
  const u = await createTestUser();
  await createProfile(u.client, { id: u.userId, username: `op_${u.userId.slice(0, 8)}` });
  return u;
}

describe('submitOpinion', () => {
  it('replaces the existing opinion, dropping scores and tags that were removed', async () => {
    const { userId, client } = await surfer();
    const first = await submitOpinion(client, {
      boardId: BOARD,
      text: 'first go',
      scores: { overall_rating: 2, speed: 3 },
      tags: { fin_setup: ['TWIN', 'QUAD'] },
    });
    const second = await submitOpinion(client, {
      boardId: BOARD,
      scores: { overall_rating: 5 },
      tags: { fin_setup: ['TRI'] },
    });

    expect(second).toBe(first);
    const [op, ...rest] = await getOpinions(client, { boardId: BOARD, userId });
    expect(rest).toEqual([]);
    expect(op.text).toBeUndefined();
    expect(op.scores).toEqual({ overall_rating: 5 });
    expect(op.tags).toEqual({ fin_setup: ['TRI'] });
  });

  it('keeps the old opinion intact when an edit fails', async () => {
    const { userId, client } = await surfer();
    await submitOpinion(client, { boardId: BOARD, text: 'keep me', scores: { overall_rating: 4 }, tags: {} });
    await expect(
      submitOpinion(client, { boardId: BOARD, scores: { overall_rating: 'x' as unknown as number }, tags: {} }),
    ).rejects.toBeTruthy();
    const [op] = await getOpinions(client, { boardId: BOARD, userId });
    expect(op.text).toBe('keep me');
    expect(op.scores).toEqual({ overall_rating: 4 });
  });

  it('rejects signed-out callers', async () => {
    await expect(submitOpinion(anonClient(), { boardId: BOARD, scores: {}, tags: {} })).rejects.toBeTruthy();
  });
});
