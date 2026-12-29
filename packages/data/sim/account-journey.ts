import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join as joinPath } from 'node:path';
import { promisify } from 'node:util';
import { expect } from 'vitest';
import {
  addBoard, addFin, deleteAccount, deleteOpinion, downloadMyData, follow, getBlocked, getBoardPage, getBoards, getCatalogue, getComparison, getFinPage,
  getFins, getHomePage, getOpinions, getShaper, getSurferPage, join, rateFin, reportContent, savePhoto, setBlocked, setOwned, submitOpinion,
  updateSurfer, voteOnOpinion, wish, type Client,
} from '../src/index.ts';

type Person = { id: string; client: Client };
const unzip = promisify(execFile);
const eq = (value: string) => `eq.${value}`;
const size = { height: `6'2"`, weight: '185 lbs' };
const privateSize = { height: null, weight: null };
const scores = { overall_rating: 5, buy_again: 1 };
const verify = (client: Client, kind: 'board' | 'fin' | 'surfer', id: string, action: string) =>
  client.rpc('moderate_report', { p_kind: kind, p_id: id, p_action: action });

export const verifyListing = (client: Client, kind: 'board' | 'fin', id: string, approve: boolean) =>
  client.rpc('verify_listing', { p_kind: kind, p_id: id, p_approve: approve });

async function privateRows(client: Client, table: string, filters: Record<string, string>) {
  await client.select(table, filters).then((rows) => expect(rows, table).toEqual([]), (error) => expect(error, table).toMatchObject({ code: '42501' }));
}

async function checkHidden(owner: Person, others: Client[], ids: { board: string; fin: string; opinion: string; finOpinion: string }, hides: ('board' | 'fin')[]) {
  const rows: [string, Record<string, string>][] = [
    ...(hides.includes('board') ? [['opinions', { id: eq(ids.opinion) }], ['opinion_scores', { opinion_id: eq(ids.opinion) }], ['opinion_tags', { opinion_id: eq(ids.opinion) }], ['board_stats', { board_id: eq(ids.board) }]] as [string, Record<string, string>][] : []),
    ...(hides.includes('fin') ? [['fin_opinions', { id: eq(ids.finOpinion) }]] as [string, Record<string, string>][] : []),
  ];
  for (const [table, filter] of rows) {
    for (const other of others) await privateRows(other, table, filter);
    if (table !== 'opinion_tags') expect((await owner.client.select(table, filter)).length, `The author lost sight of their own ${table}`).toBeGreaterThan(0);
  }
  if (!hides.includes('board')) return;
  for (const other of others) expect((await getCatalogue(other)).scores.boards[ids.board]).toBeUndefined();
  expect((await getCatalogue(owner.client)).scores.boards[ids.board]).toMatchObject({ opinion_count: 1 });
}

async function checkSizes(owner: Person, other: Person, guest: Client, shared: boolean) {
  expect((await join(owner.client)).surfer).toMatchObject({ ...size, shareSize: shared });
  expect((await getSurferPage(owner.client, owner.id))?.surfer).toMatchObject({ ...size, shareSize: shared });
  expect(await owner.client.select('profile_sizes', { user_id: eq(owner.id), select: 'height,weight' })).toEqual([size]);
  const filter = { id: eq(owner.id), select: 'height,weight' };
  for (const client of [guest, other.client]) {
    expect(await client.select('profiles', filter)).toEqual([shared ? size : privateSize]);
    const page = await getSurferPage(client, owner.id);
    expect(page?.surfer.height).toBe(shared ? size.height : undefined);
    expect(page?.surfer.weight).toBe(shared ? size.weight : undefined);
    await privateRows(client, 'profile_sizes', { user_id: eq(owner.id) });
  }
}

async function checkPending(client: Client, board: string, fin: string, mine: boolean) {
  const [boardPage, finPage] = await Promise.all([getBoardPage(client, board), getFinPage(client, fin)]);
  if (mine) {
    expect(boardPage).toMatchObject({ board: { id: board, pending: true }, opinions: [{ isMine: true }] });
    expect(finPage).toMatchObject({ fin: { id: fin, pending: true }, opinions: [{ isMine: true }] });
  } else {
    expect(boardPage).toBeNull();
    expect(finPage).toBeNull();
    await privateRows(client, 'boards', { id: eq(board) });
    await privateRows(client, 'fins', { id: eq(fin) });
    await privateRows(client, 'opinions', { board_id: eq(board) });
    await privateRows(client, 'fin_opinions', { fin_id: eq(fin) });
  }
  for (const [table, id] of [['board_list', board], ['fin_list', fin]]) {
    expect(await client.select(table, { id: eq(id), select: 'id,pending' })).toEqual(mine ? [{ id, pending: true }] : []);
  }
  const shelf = await getCatalogue(client);
  expect(shelf.news!.boards.some(({ id }) => id === board)).toBe(false);
  expect(shelf.news!.fins.some(({ id }) => id === fin)).toBe(false);
  expect(shelf.scores.boards[board]).toBeUndefined();
  expect(shelf.scores.fins[fin]).toBeUndefined();
  expect(shelf.pending?.boards.some(({ id }) => id === board) ?? false).toBe(mine);
  expect(shelf.pending?.fins.some(({ id }) => id === fin) ?? false).toBe(mine);
}

interface Archive {
  account: { id: string; email: string };
  profile: { id: string; height: string; weight: string; share_size: boolean };
  photos: string[];
  legacy_photos: string[];
  opinions: { id: string; owned: string }[];
  fin_opinions: { id: string }[];
  reports: { kind: string; target_id: string; reason: string }[];
  blocks: { blocked_id: string }[];
}

async function checkArchive(blob: Blob, expectContents: (account: Archive) => void, files: Record<string, string>) {
  const folder = await mkdtemp(joinPath(tmpdir(), 'glidr-export-'));
  const zip = joinPath(folder, 'glidr.zip');
  try {
    await writeFile(zip, new Uint8Array(await blob.arrayBuffer()));
    const entries = (await unzip('unzip', ['-Z1', zip])).stdout.trimEnd().split('\n');
    expect(entries.sort()).toEqual(['account.json', ...Object.keys(files)].sort());
    const json = (await unzip('unzip', ['-p', zip, 'account.json'])).stdout;
    expectContents(JSON.parse(json));
    for (const [member, bytes] of Object.entries(files)) expect((await unzip('unzip', ['-p', zip, member])).stdout).toBe(bytes);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

export async function rehearseAccount(login: () => Promise<Person>, guest: Client, admin: Client, seedLegacy?: (id: string) => Promise<{ path: string; bytes: string }>) {
  const owner = await login();
  const name = `Rehearsal ${owner.id}`;
  const username = `Surfer_${owner.id.slice(0, 8)}`;
  const people = [owner];
  const listings: { table: string; id: string }[] = [];
  const add = async (kind: 'board' | 'fin', suffix: string) => {
    const id = kind === 'board' ? await addBoard(owner.client, { shaper: name, name: `${name} ${suffix}`, type: 'FISH' })
      : await addFin(owner.client, { maker: name, name: suffix });
    listings.push({ table: kind === 'board' ? 'boards' : 'fins', id });
    return id;
  };
  const legacyBucket = '/storage/v1/object/board-images/';
  try {
    const other = await login();
    people.push(other);
    const me = owner.client;
    const them = other.client;
    expect(await join(me)).toMatchObject({ surfer: { id: owner.id }, isNew: true });
    expect(await join(me)).toMatchObject({ isNew: false });
    await join(them);
    await updateSurfer(me, owner.id, { username, ...size });
    await updateSurfer(them, other.id, size);
    await expect(updateSurfer(them, other.id, { username: username.toUpperCase() })).rejects.toMatchObject({ code: '23505' });
    await updateSurfer(them, owner.id, { height: 'tiny', shareSize: true });
    await checkSizes(owner, other, guest, false);
    const board = await add('board', 'Fish');
    const fin = await add('fin', 'Keel');
    const rateBoard = (client: Client, text: string, boardId = board) => submitOpinion(client, { boardId, text, scores, tags: {}, owned: 'before' });
    const photo = (client: Client, id: string, bytes: string, type = 'image/png') => savePhoto(client, id, { file: new Blob([bytes], { type }), ink: 'blue' });
    const opinion = await rateBoard(me, 'Paddles easily.');
    await rateFin(me, owner.id, { finId: fin, rating: 5, text: 'Drive.' });
    await Promise.all([guest, them, me].map((client) => checkPending(client, board, fin, client === me)));
    for (const [kind, id] of [['board', board], ['fin', fin]] as const) {
      expect(await admin.select('listing_review_queue', { id: eq(id), select: 'kind,id' })).toEqual([{ kind, id }]);
      for (const client of [guest, them, me]) await privateRows(client, 'listing_review_queue', { id: eq(id) });
    }
    await expect(rateBoard(them, 'Did not ride.')).rejects.toBeTruthy();
    await expect(rateFin(them, other.id, { finId: fin, rating: 3 })).rejects.toBeTruthy();
    await expect(photo(me, opinion, 'pending')).rejects.toBeTruthy();
    const photoFolder = `opinion/${opinion}`;
    expect(await admin.listFiles(photoFolder)).toEqual([]);
    for (const [kind, id] of [['board', board], ['fin', fin]] as const) {
      await expect(verifyListing(me, kind, id, true)).rejects.toBeTruthy();
      await expect(verifyListing(guest, kind, id, true)).rejects.toBeTruthy();
      const rejected = await add(kind, 'Rejected');
      await verifyListing(admin, kind, rejected, false);
      expect(await me.select(kind === 'board' ? 'boards' : 'fins', { id: eq(rejected) })).toEqual([]);
      await verifyListing(admin, kind, id, true);
    }
    const rival = await add('board', 'Log');
    await verifyListing(admin, 'board', rival, true);
    const approved = (await getBoardPage(guest, board))!.board;
    expect(approved.pending).toBeFalsy();
    expect((await getBoards(guest, { search: approved.name })).map(({ id }) => id)).toContain(board);
    expect((await getShaper(guest, approved.shaperId))?.name).toBe(name);
    expect(await addBoard(them, { name: ` ${approved.name.toLowerCase()}`, shaper: name.toUpperCase(), type: approved.type })).toBe(board);
    expect(await addFin(them, { maker: ` ${name.toLowerCase()}`, name: 'keel ' })).toBe(fin);
    expect((await getFins(guest, { search: `${name} Keel` })).map(({ id }) => id)).toContain(fin);
    await expect(rateFin(them, owner.id, { finId: fin, rating: 1 })).rejects.toBeTruthy();
    await expect(submitOpinion(me, { boardId: board, scores: { overall_rating: 9 }, tags: {} })).rejects.toBeTruthy();
    await expect(rateBoard(me, 'See https://spam.example')).rejects.toMatchObject({ code: 'P0001' });
    await expect(rateFin(me, owner.id, { finId: fin, rating: 1, text: 'Contact spam@example.com' })).rejects.toMatchObject({ code: 'P0001' });
    const opinions = (client: Client) => getOpinions(client, { boardId: board, userId: owner.id });
    const build = (construction: string[], keepRest = false) => submitOpinion(me, { boardId: board, scores, tags: { construction }, keepRest });
    for (const invalid of [['PU', 'EPS'], [' '], ['foam\nwood'], ['x'.repeat(61)]]) await expect(build(invalid)).rejects.toBeTruthy();
    expect(await build(['Lib Tech'])).toBe(opinion);
    expect(await build([], true)).toBe(opinion);
    expect((await opinions(guest))[0].tags.construction).toEqual(['Lib Tech']);
    expect(await build([])).toBe(opinion);
    expect((await opinions(guest))[0].tags.construction).toBeUndefined();
    expect(await build(['Flax / recycled foam'])).toBe(opinion);
    expect(await submitOpinion(me, { boardId: board, text: '100% "magic"', scores, tags: { fin_setup: ['2+1'], fin: [fin] } })).toBe(opinion);
    expect((await opinions(guest))[0].tags.construction).toEqual(['Flax / recycled foam']);
    expect((await getBoardPage(guest, board))!.board.constructions).toBeUndefined();
    const finOpinion = (await getFinPage(guest, fin))!.opinions[0].id;
    await updateSurfer(me, owner.id, { shareSize: true });
    await checkSizes(owner, other, guest, true);
    expect((await opinions(them))[0]).toMatchObject({ ...size, isMySize: true });
    expect((await getFinPage(guest, fin))!.opinions[0]).toMatchObject(size);
    await me.update('profiles', { id: eq(owner.id) }, size);
    await checkSizes(owner, other, guest, false);
    await updateSurfer(me, owner.id, { shareSize: true });
    await updateSurfer(me, owner.id, { shareSize: false });
    await checkSizes(owner, other, guest, false);
    expect((await opinions(them))[0]).toMatchObject({ height: undefined, weight: undefined, isMySize: false });
    expect((await opinions(me))[0]).toMatchObject(size);
    await follow(them, other.id, owner.id);
    await voteOnOpinion(them, other.id, opinion, 1);
    expect(await them.select('opinion_votes', { opinion_id: eq(opinion), select: 'user_id,vote' })).toEqual([{ user_id: other.id, vote: 1 }]);
    expect(await them.select('follows', { following_id: eq(owner.id), select: 'follower_id' })).toEqual([{ follower_id: other.id }]);
    for (const client of [me, guest]) {
      await privateRows(client, 'opinion_votes', { opinion_id: eq(opinion) });
      await privateRows(client, 'follows', { following_id: eq(owner.id) });
      expect(await client.select('opinion_vote_counts', { opinion_id: eq(opinion), select: 'upvotes,downvotes' })).toEqual([{ upvotes: 1, downvotes: 0 }]);
      expect((await opinions(client))[0]).toMatchObject({ id: opinion, text: '100% "magic"', scores, tags: { fin_setup: ['2+1'], fin: [fin] }, fin: { id: fin }, votes: 1, myVote: 0 });
      expect((await getSurferPage(client, owner.id))?.badges.find(({ id }) => id === 'enabler')?.count).toBe(1);
    }
    expect((await opinions(them))[0]).toMatchObject({ isFollowed: true, myVote: 1 });
    expect(await getFinPage(me, fin)).toMatchObject({ opinions: [{ userId: owner.id, rating: 5, text: 'Drive.', isMine: true }], boards: [{ id: board }] });
    expect((await getBoardPage(me, board))?.favouriteFins).toMatchObject([{ id: fin, surfers: 1 }]);
    await wish(me, owner.id, rival);
    await expect(wish(them, owner.id, board)).rejects.toBeTruthy();
    await setOwned(me, opinion, 'before');
    await setOwned(them, opinion, 'now');
    expect(await me.select('opinion_ownership', { opinion_id: eq(opinion), select: 'owned' })).toEqual([{ owned: 'before' }]);
    expect(await getSurferPage(me, owner.id)).toMatchObject({ wishlist: [{ id: rival }], quiver: [{ opinion: { owned: 'before' } }] });
    for (const client of [guest, them]) {
      expect(await getSurferPage(client, owner.id)).toMatchObject({ wishlist: [], quiver: [{ opinion: { owned: 'never' } }] });
      expect(await client.select('opinions', { id: eq(opinion), select: 'owned' })).toEqual([{ owned: 'never' }]);
      await privateRows(client, 'opinion_ownership', { opinion_id: eq(opinion) });
    }
    await expect(photo(them, opinion, 'forged')).rejects.toBeTruthy();
    await photo(me, opinion, 'first', 'image/webp');
    const [first] = await me.listFiles(photoFolder);
    await photo(me, opinion, 'second');
    await deleteOpinion(them, opinion);
    const latest = (await opinions(me))[0].photo!;
    const second = decodeURIComponent(new URL(latest.url).pathname.split('/public/images/')[1]);
    expect(second).not.toBe(first);
    expect(latest.ink).toBe('blue');
    const orphan = `profile/${owner.id}/unlinked.png`;
    await me.uploadFile(orphan, new Blob(['orphan']), 'image/png');
    const foreign = `profile/${other.id}/other.png`;
    await them.uploadFile(foreign, new Blob(['someone else']), 'image/png');
    expect((await getBoardPage(me, board))?.opinions[0]).toMatchObject({ id: opinion, isMine: true });
    expect((await getHomePage(me, owner.id)).latest.map(({ opinion }) => opinion.id)).toContain(opinion);
    expect((await getComparison(me, board, rival))?.sides.map((side) => side.board.id)).toEqual([board, rival]);
    for (const reason of [' ', 'x'.repeat(501)]) await expect(reportContent(them, 'board', opinion, reason)).rejects.toBeTruthy();
    await expect(reportContent(them, 'board', board, 'Wrong kind of ID')).rejects.toBeTruthy();
    await expect(reportContent(guest, 'surfer', owner.id, 'Guest report')).rejects.toBeTruthy();
    const reason = 'Please review this.';
    for (const [kind, id] of [['board', opinion], ['fin', finOpinion], ['surfer', owner.id]] as const) {
      await reportContent(them, kind, id, reason);
      await reportContent(them, kind, id, reason);
      expect(await them.select('reports', { kind: eq(kind), target_id: eq(id), select: 'user_id,reason' })).toEqual([{ user_id: other.id, reason }]);
      for (const client of [guest, me]) await privateRows(client, 'reports', { target_id: eq(id) });
    }
    await expect(setBlocked(them, other.id, true)).rejects.toBeTruthy();
    await setBlocked(them, owner.id, true);
    await setBlocked(them, owner.id, true);
    expect(await getBlocked(them)).toEqual([{ id: owner.id, username }]);
    expect(await getBlocked(me)).toEqual([]);
    await privateRows(me, 'blocks', { blocked_id: eq(owner.id) });
    expect(await getSurferPage(them, owner.id)).toMatchObject({ surfer: { id: owner.id }, isFollowed: false, quiver: [] });
    expect(await opinions(them)).toEqual([]);
    expect(await getBoardPage(them, board)).toMatchObject({ board: { opinionCount: 0 }, opinions: [] });
    expect(await getFinPage(them, fin)).toMatchObject({ fin: { opinionCount: 0 }, opinions: [] });
    await privateRows(them, 'images', { owner_id: eq(opinion) });
    expect((await opinions(guest))[0]).toMatchObject({ id: opinion, votes: 1 });
    expect(await them.rpc('export_account')).toMatchObject({
      blocks: [{ blocked_id: owner.id }], reports: expect.arrayContaining([expect.objectContaining({ kind: 'surfer', target_id: owner.id, reason })]),
      votes: [{ opinion_id: opinion, vote: 1 }], follows: [],
    });
    await setBlocked(them, owner.id, false);
    expect(await getBlocked(them)).toEqual([]);
    expect((await opinions(them))[0]).toMatchObject({ id: opinion, isFollowed: false, votes: 1, myVote: 1 });
    await expect(verify(them, 'board', opinion, 'hide')).rejects.toBeTruthy();
    await expect(verify(guest, 'board', opinion, 'hide')).rejects.toBeTruthy();
    for (const [kind, id] of [['board', opinion], ['fin', finOpinion]] as const) {
      const visible = async () => kind === 'board' ? (await opinions(guest)).map(({ id }) => id) : (await getFinPage(guest, fin))!.opinions.map(({ id }) => id);
      await verify(admin, kind, id, 'hide');
      expect(await visible()).not.toContain(id);
      await checkHidden(owner, [guest, them], { board, fin, opinion, finOpinion }, [kind]);
      await verify(admin, kind, id, 'restore');
      expect(await visible()).toContain(id);
    }
    await verify(admin, 'surfer', owner.id, 'dismiss');
    expect(await them.select('reports', { target_id: eq(owner.id) })).toEqual([]);
    expect((await opinions(guest))[0].id).toBe(opinion);
    await reportContent(them, 'surfer', owner.id, reason);
    await updateSurfer(me, owner.id, { shareSize: true });
    await verify(admin, 'surfer', owner.id, 'suspend');
    expect(await opinions(guest)).toEqual([]);
    expect((await getFinPage(guest, fin))!.opinions).toEqual([]);
    await checkHidden(owner, [guest, them], { board, fin, opinion, finOpinion }, ['board', 'fin']);
    await expect(rateBoard(me, 'Still here.', rival)).rejects.toBeTruthy();
    await updateSurfer(me, owner.id, { shareSize: false });
    await verify(admin, 'surfer', owner.id, 'reinstate');
    expect((await opinions(guest))[0]).toMatchObject({ id: opinion, height: undefined, weight: undefined });
    expect((await getFinPage(guest, fin))!.opinions[0].id).toBe(finOpinion);
    await expect(guest.rpc('export_account')).rejects.toBeTruthy();
    await expect(them.rpc('export_account', { p_id: owner.id })).rejects.toBeTruthy();
    await expect(deleteAccount(them, owner.id)).rejects.toBeTruthy();
    const pendingBoard = await add('board', 'Unreviewed');
    const pendingFin = await add('fin', 'Unreviewed');
    const legacy = await seedLegacy?.(owner.id);
    if (legacy) await expect(them.request(`${legacyBucket}${legacy.path}`, { method: 'GET' })).rejects.toBeTruthy();
    const data = await me.rpc<Archive>('export_account');
    const contents = (account: Archive) => {
      expect(account).toMatchObject({ account: { id: owner.id }, profile: { id: owner.id, username, ...size, share_size: false }, opinions: [{ id: opinion, owned: 'before', scores }], fin_opinions: [{ id: finOpinion, rating: 5 }], wishes: [{ board_id: rival }], votes: [], reports: [], blocks: [] });
      expect(account.account.email).toContain('@');
      expect(Object.keys(account.account)).not.toContain('encrypted_password');
      expect(account.photos.slice().sort()).toEqual([first, second, orphan].sort());
      expect(account).toMatchObject({ boards: [{ id: pendingBoard }], fins: [{ id: pendingFin }] });
      expect(account.legacy_photos).toEqual(legacy ? [legacy.path] : []);
      expect(JSON.stringify(account)).not.toContain(foreign);
    };
    contents(data);
    await checkArchive(await downloadMyData(me), contents, {
      [`photos/${first}`]: 'first', [`photos/${second}`]: 'second', [`photos/${orphan}`]: 'orphan',
      ...(legacy && { [`legacy-photos/${legacy.path}`]: legacy.bytes }),
    });
    await setBlocked(them, owner.id, true);
    await reportContent(them, 'surfer', owner.id, reason);
    await expect(me.rpc('delete_account')).rejects.toBeTruthy();
    await deleteAccount(me, owner.id);
    people.shift();
    await expect(join(me)).rejects.toBeTruthy();
    await expect(me.uploadFile(orphan, new Blob(['after deletion']), 'image/png')).rejects.toBeTruthy();
    expect(await getSurferPage(admin, owner.id)).toBeNull();
    await expect(me.rpc('export_account')).rejects.toBeTruthy();
    expect(await getBlocked(them)).toEqual([]);
    expect(await admin.select('reports', { target_id: eq(owner.id) })).toEqual([]);
    expect(await them.listFiles(`profile/${other.id}`)).toContain(foreign);
    expect(await admin.listFiles(photoFolder)).toEqual([]);
    expect(await admin.listFiles(`profile/${owner.id}`)).toEqual([]);
    if (legacy) await expect(admin.request(`${legacyBucket}${legacy.path}`, { method: 'GET' })).rejects.toBeTruthy();
    expect(await admin.select('boards', { id: eq(pendingBoard) })).toEqual([]);
    expect(await admin.select('fins', { id: eq(pendingFin) })).toEqual([]);
    for (const [table, filters] of [['profile_sizes', { user_id: eq(owner.id) }], ['opinion_ownership', { opinion_id: eq(opinion) }], ['opinion_votes', { opinion_id: eq(opinion) }], ['fin_opinions', { id: eq(finOpinion) }], ['opinions', { id: eq(opinion) }]] as const) expect(await admin.select(table, filters)).toEqual([]);
    await expect(admin.request(`/auth/v1/admin/users/${owner.id}`, { method: 'GET' })).rejects.toMatchObject({ status: 404 });
  } finally {
    try {
      for (const person of people) await deleteAccount(person.client, person.id);
    } finally {
      for (const { table, id } of listings.reverse()) await admin.delete(table, { id: eq(id) });
      await admin.delete('shapers', { name: eq(name) });
    }
  }
}
