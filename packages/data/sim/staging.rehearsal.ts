import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import {
  addBoard, addFin, Client, deleteAccount, deleteOpinion, getBoardPage, getBoards, getComparison, getFinPage, getFins, getHomePage, getOpinions, getShaper, getSurferPage, join,
  rateFin, savePhoto, setOwned, submitOpinion, updateSurfer, voteOnOpinion, wish,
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
  const addPhoto = (by: typeof surfer, opinionId: string) =>
    savePhoto(by.client, opinionId, { file: new Blob(['x'], { type: 'image/png' }), ink: 'blue' });
  let photoFolder = '';

  try {
    expect(await join(surfer.client)).toMatchObject({ surfer: { id: surfer.id }, isNew: true });
    expect(await join(surfer.client)).toMatchObject({ isNew: false });
    await join(forger.client);
    await updateSurfer(surfer.client, surfer.id, { username, height: `6'2"` });
    await expect(updateSurfer(forger.client, forger.id, { username: username.toUpperCase() })).rejects.toMatchObject({ code: '23505' });
    await updateSurfer(forger.client, surfer.id, { height: 'tiny' });
    expect((await getSurferPage(forger.client, surfer.id))?.surfer).toMatchObject({ username, height: `6'2"` });

    const [board, rival] = await getBoards(surfer.client, { limit: 2 });
    expect((await getBoards(surfer.client, { search: `${board.shaper} ${board.name}` })).map(({ id }) => id)).toContain(board.id);
    expect((await getShaper(surfer.client, board.shaperId))?.name).toBe(board.shaper);
    expect(await addBoard(surfer.client, { name: ` ${board.name.toLowerCase()}`, shaper: board.shaper.toUpperCase(), type: board.type })).toBe(board.id);

    const finId = await addFin(surfer.client, { maker: 'FCS', name: 'Performer' });
    expect(await addFin(forger.client, { maker: ' fcs', name: 'performer ' })).toBe(finId);
    expect((await getFins(surfer.client, { search: 'fcs performer' })).map(({ id }) => id)).toContain(finId);
    await rateFin(surfer.client, surfer.id, { finId, rating: 5, text: 'Drive.' });
    await expect(rateFin(forger.client, surfer.id, { finId, rating: 1 })).rejects.toBeTruthy();

    await expect(submitOpinion(surfer.client, { boardId: board.id, scores: { overall_rating: 9 }, tags: {} })).rejects.toBeTruthy();
    const opinionId = await submitOpinion(surfer.client, { boardId: board.id, text: '100% "magic"', scores: { overall_rating: 5, buy_again: 1 }, tags: { fin_setup: ['2+1'], fin: [finId] } });
    await voteOnOpinion(forger.client, forger.id, opinionId, 1);
    const [opinion] = await getOpinions(new Client(STAGING_URL, STAGING_KEY), { boardId: board.id, userId: surfer.id });
    expect(opinion).toMatchObject({ id: opinionId, text: '100% "magic"', scores: { overall_rating: 5, buy_again: 1 }, tags: { fin_setup: ['2+1'], fin: [finId] }, fin: { id: finId }, votes: 1 });
    expect(await getFinPage(surfer.client, finId)).toMatchObject({ opinions: [{ userId: surfer.id, rating: 5, text: 'Drive.', isMine: true }], boards: [{ id: board.id }] });
    expect((await getBoardPage(surfer.client, board.id))?.favouriteFins).toMatchObject([{ id: finId, surfers: 1 }]);
    await wish(surfer.client, surfer.id, rival.id);
    await expect(wish(forger.client, surfer.id, board.id)).rejects.toBeTruthy();
    await setOwned(forger.client, opinionId, 'never');
    await setOwned(surfer.client, opinionId, 'before');
    expect(await getSurferPage(surfer.client, surfer.id)).toMatchObject({ wishlist: [{ id: rival.id }], quiver: [{ opinion: { owned: 'before' } }] });
    expect((await getSurferPage(forger.client, surfer.id))?.wishlist).toEqual([]);
    photoFolder = `opinion/${opinionId}`;
    await expect(addPhoto(forger, opinionId)).rejects.toBeTruthy();
    await addPhoto(surfer, opinionId);
    await addPhoto(surfer, opinionId);
    await deleteOpinion(forger.client, opinionId);
    const [{ photo }] = await getOpinions(surfer.client, { userId: surfer.id });
    expect(photo?.ink).toBe('blue');
    expect((await fetch(photo!.url)).status).toBe(200);
    expect((await getBoardPage(surfer.client, board.id))?.opinions[0]).toMatchObject({ id: opinionId, isMine: true });
    const home = await getHomePage(surfer.client, surfer.id);
    expect(home.highlights[0].board.photo).toBeTruthy();
    expect(home.latest[0]).toMatchObject({ board: { id: board.id }, opinion: { id: opinionId } });
    expect((await getComparison(surfer.client, board.id, rival.id))?.sides.map((side) => side.board.id)).toEqual([board.id, rival.id]);
  } finally {
    for (const { client, id } of [surfer, forger]) await deleteAccount(client, id);
  }

  expect(await getSurferPage(admin, surfer.id)).toBeNull();
  expect(await admin.listFiles(photoFolder)).not.toContainEqual(expect.stringContaining('.png'));
  await expect(admin.request(`/auth/v1/admin/users/${surfer.id}`, { method: 'GET' })).rejects.toMatchObject({ status: 404 });
});
