import { describe, it, expect } from 'vitest';
import { deleteAccount } from '../src/queries/account';
import { uploadImage } from '../src/queries/images';
import { submitOpinion, voteOnOpinion } from '../src/queries/opinions';
import { createProfile } from '../src/queries/profiles';
import { follow } from '../src/queries/follows';
import { submitShaper } from '../src/queries/shapers';
import { anonClient, createTestUser, serviceClient } from './helpers';

const BOARD = '20000000-0000-0000-0000-000000000001';

async function surfer() {
  const u = await createTestUser();
  await createProfile(u.client, { id: u.userId, username: `acc_${u.userId.slice(0, 8)}` });
  return u;
}

describe('deleteAccount', () => {
  it('removes the login and everything personal, and leaves other surfers and the catalogue alone', async () => {
    const admin = serviceClient();
    const leaver = await surfer();
    const stayer = await surfer();

    const leaverOpinion = await submitOpinion(leaver.client, { boardId: BOARD, scores: { overall_rating: 3 }, tags: {} });
    const stayerOpinion = await submitOpinion(stayer.client, { boardId: BOARD, scores: { overall_rating: 4 }, tags: {} });
    await voteOnOpinion(leaver.client, leaver.userId, stayerOpinion, 1);
    await voteOnOpinion(stayer.client, stayer.userId, leaverOpinion, 1);
    await follow(leaver.client, leaver.userId, stayer.userId);
    await follow(stayer.client, stayer.userId, leaver.userId);
    const name = `Leaver Shapes ${leaver.userId.slice(0, 8)}`;
    await submitShaper(leaver.client, { name });
    await uploadImage(leaver.client, {
      ownerType: 'profile', ownerId: leaver.userId, file: new Blob(['x'], { type: 'image/jpeg' }), ext: 'jpg', contentType: 'image/jpeg',
    });

    await deleteAccount(leaver.client, leaver.userId);

    expect((await admin.auth.admin.getUserById(leaver.userId)).data.user).toBeNull();
    expect((await admin.from('profiles').select('id').eq('id', leaver.userId)).data).toEqual([]);
    expect((await admin.from('opinions').select('id').eq('user_id', leaver.userId)).data).toEqual([]);
    expect((await admin.from('images').select('id').eq('owner_id', leaver.userId)).data).toEqual([]);
    expect((await admin.storage.from('images').list(`profile/${leaver.userId}`)).data).toEqual([]);

    expect((await admin.from('shapers').select('submitted_by').eq('name', name)).data).toEqual([{ submitted_by: null }]);
    expect((await admin.from('opinions').select('id').eq('id', stayerOpinion)).data).toHaveLength(1);
    expect((await admin.auth.admin.getUserById(stayer.userId)).data.user?.id).toBe(stayer.userId);
  });

  it('rejects signed-out callers', async () => {
    const { error } = await anonClient().rpc('delete_account');
    expect(error).toBeTruthy();
  });
});
