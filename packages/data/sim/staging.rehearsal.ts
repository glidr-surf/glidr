import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import {
  Client, createProfile, deleteAccount, deleteOpinion, getBoards, getLandingStats, getOpinions, getProfile, getShaper,
  isUsernameAvailable, submitBoard, submitOpinion, submitShaper, updateProfile, uploadImage, voteOnOpinion,
} from '../src/index.ts';

const { STAGING_URL, STAGING_KEY, STAGING_SERVICE_KEY } = process.env as Record<string, string>;
const admin = new Client(STAGING_URL, STAGING_SERVICE_KEY);

async function signIn(): Promise<{ id: string; client: Client }> {
  const email = `rehearsal-${randomUUID()}@example.com`;
  const post = async (path: string, body: object) =>
    (await admin.request(`/auth/v1/admin/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
  await post('users', { email, email_confirm: true });
  const { email_otp } = await post('generate_link', { type: 'magiclink', email });
  const client = new Client(STAGING_URL, STAGING_KEY);
  return { id: (await client.verifyCode(email, email_otp)).user.id, client };
}

it('a surfer signs up, posts, meets a forger, and leaves without a trace', async () => {
  const [surfer, forger] = [await signIn(), await signIn()];
  const username = `Surfer_${surfer.id.slice(0, 8)}`;
  const setAvatar = (by: typeof surfer, ownerId: string) =>
    uploadImage(by.client, { ownerType: 'profile', ownerId, file: new Blob(['x'], { type: 'image/jpeg' }), ext: 'jpg', contentType: 'image/jpeg' });

  try {
    await createProfile(surfer.client, { id: surfer.id, username });
    expect(await isUsernameAvailable(surfer.client, username)).toBe(true);
    expect(await isUsernameAvailable(forger.client, username.toUpperCase())).toBe(false);
    await expect(createProfile(forger.client, { id: forger.id, username: username.toUpperCase() })).rejects.toMatchObject({ code: '23505' });
    await createProfile(forger.client, { id: forger.id, username: `${username}_b` });
    await updateProfile(surfer.client, surfer.id, { height: `6'2"` });

    await expect(setAvatar(forger, surfer.id)).rejects.toMatchObject({ status: 400 });
    expect(await admin.listFiles(`profile/${surfer.id}`)).toEqual([]);
    await setAvatar(surfer, surfer.id);
    await setAvatar(surfer, surfer.id);
    const profile = await getProfile(forger.client, surfer.id);
    expect(profile).toMatchObject({ username, height: `6'2"` });
    expect((await fetch(profile!.avatarUrl!)).status).toBe(200);

    const [board] = await getBoards(surfer.client, { limit: 1 });
    expect((await getBoards(surfer.client, { search: `${board.shaper} ${board.name}` })).map(({ id }) => id)).toContain(board.id);
    expect((await getShaper(surfer.client, board.shaperId))?.name).toBe(board.shaper);
    expect(await submitShaper(surfer.client, { name: board.shaper.toUpperCase() })).toBe(board.shaperId);
    expect(await submitBoard(surfer.client, { ...board, name: board.name.toLowerCase() })).toBe(board.id);

    await expect(submitOpinion(surfer.client, { boardId: board.id, scores: { overall_rating: 9 }, tags: {} })).rejects.toBeTruthy();
    const opinionId = await submitOpinion(surfer.client, { boardId: board.id, text: '100% "magic"', scores: { overall_rating: 5, buy_again: 1 }, tags: { fin_setup: ['2+1'] } });
    await voteOnOpinion(forger.client, forger.id, opinionId, 1);
    const [opinion] = await getOpinions(new Client(STAGING_URL, STAGING_KEY), { boardId: board.id, userId: surfer.id });
    expect(opinion).toMatchObject({ id: opinionId, text: '100% "magic"', scores: { overall_rating: 5, buy_again: 1 }, tags: { fin_setup: ['2+1'] }, upvotes: 1 });
    await deleteOpinion(forger.client, opinionId);
    expect(await getOpinions(surfer.client, { userId: surfer.id })).toHaveLength(1);
    expect((await getLandingStats(surfer.client)).totalOpinions).toBeGreaterThan(0);
  } finally {
    for (const { client, id } of [surfer, forger]) await deleteAccount(client, id);
  }

  expect(await getProfile(admin, surfer.id)).toBeNull();
  expect(await admin.listFiles(`profile/${surfer.id}`)).toEqual([]);
  await expect(admin.request(`/auth/v1/admin/users/${surfer.id}`, { method: 'GET' })).rejects.toMatchObject({ status: 404 });
});
