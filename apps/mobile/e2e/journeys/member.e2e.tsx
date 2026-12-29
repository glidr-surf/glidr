import { screen, waitFor } from '@testing-library/react-native';
import { Blob, resolveObjectURL } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { URL } from 'node:url';
import { getBoard, getFinPage, getSurferPage, removePhoto, submitOpinion } from '@glidr/data';
import { supabase } from '../../src/lib/supabase';
import { cleanupUser, createTestUser, signInSingleton, userExists, type TestUser } from '../support/auth';
import { admin, visitor } from '../support/db';
import { FLAT_TRACKER, HYPTO_KRYPTO, HYPTO_OPINION, PERFORMER, SALTY_DAWG } from '../support/fixtures';
import { savedOpinion, savedVote } from '../support/readback';
import { renderApp } from '../support/renderApp';

let member: TestUser;
beforeEach(async () => {
  member = await createTestUser();
  await signInSingleton(member);
});
afterEach(async () => {
  jest.restoreAllMocks();
  await cleanupUser(member);
});

const post = () =>
  submitOpinion(supabase, {
    boardId: FLAT_TRACKER,
    text: 'Original words.',
    scores: { overall_rating: 2, buy_again: 0, speed: 7 },
    tags: { board_length: [`6'4½"`], board_width: [`20 1/4"`], board_volume: ['33.8L'], construction: ['PU'], fin_setup: ['TWIN'], fin: [PERFORMER] },
  });

describe('a member', () => {
  it('fills in every detail', async () => {
    const { user } = renderApp(`/board/${FLAT_TRACKER}`);
    expect(await screen.findByText(/\bPU\b/)).toBeTruthy();
    await user.press(await screen.findByTestId('star-4'));
    await user.press(await screen.findByTestId('buy-yes'));
    await user.press(screen.getByTestId('add-photo'));
    await user.press(await screen.findByTestId('use-photo'));
    await user.press(screen.getByTestId('more-ride'));
    await user.press(screen.getByTestId('Speed-7'));
    await user.press(screen.getByTestId('more-waves'));
    await user.press(screen.getByTestId('pick-HEAD HIGH'));
    await user.press(screen.getByTestId('pick-FUN ONES'));
    await user.press(screen.getByTestId('more-fins'));
    await user.press(screen.getByTestId('pick-TWIN'));
    await user.press(screen.getByTestId('pick-favourite-fin'));
    await user.type(await screen.findByTestId('find-fin'), 'perf');
    await user.press(await screen.findByTestId(`pick-fin-${PERFORMER}`));
    expect(await screen.findByText('FCS Performer')).toBeTruthy();
    await user.press(screen.getByTestId('more-job'));
    await user.press(screen.getByTestId('pick-DAILY DRIVER'));
    await user.press(screen.getByTestId('more-size'));
    await user.type(screen.getByTestId('dims'), `6'4 1/2 x 20 1/4 x 2 5/8, 33.8 L`);
    await user.press(screen.getByTestId('pick-PU'));
    expect(screen.getByDisplayValue('PU')).toBeTruthy();
    await user.press(screen.getByTestId('post'));

    expect(await screen.findByText('Noted.')).toBeTruthy();
    const saved = await savedOpinion(FLAT_TRACKER, member.userId);
    expect(saved).toMatchObject({
      photo: { ink: 'yellow' },
      scores: { overall_rating: 4, buy_again: 1, speed: 7 },
      tags: {
        wave_size: ['HEAD HIGH'], wave_quality: ['FUN ONES'], fin_setup: ['TWIN'], fin: [PERFORMER], quiver_role: ['DAILY DRIVER'],
        board_length: [`6'4½"`], board_width: [`20 1/4"`], board_thickness: [`2 5/8"`], board_volume: ['33.8L'],
        construction: ['PU'],
      },
    });
    expect((await fetch(saved!.photo!.url)).status).toBe(200);
    await removePhoto(supabase, saved!.id);
  });

  it('edits a construction in the quiver, then clears it', async () => {
    const id = await post();
    const { user } = renderApp('/you');
    expect(await screen.findByTestId(`board-${FLAT_TRACKER}`)).toHaveTextContent(/PU/);
    await user.press(await screen.findByTestId('edit-opinion'));
    await user.press(await screen.findByTestId('more-size'));
    await user.clear(screen.getByDisplayValue('PU'));
    await user.type(screen.getByTestId('construction'), '  Custom EPS  ');
    await user.press(screen.getByTestId('post'));
    await waitFor(() => expect(screen.getByTestId(`opinion-${id}`)).toHaveTextContent(/Custom EPS/));
    expect(await savedOpinion(FLAT_TRACKER, member.userId)).toMatchObject({ tags: { construction: ['Custom EPS'] } });

    await user.press(screen.getByTestId('edit-opinion'));
    await user.press(await screen.findByTestId('more-size'));
    expect(screen.getByDisplayValue('Custom EPS')).toBeTruthy();
    await user.press(screen.getByTestId('clear-construction'));
    await user.press(screen.getByTestId('post'));
    await waitFor(() => expect(screen.getByTestId(`opinion-${id}`)).not.toHaveTextContent(/Custom EPS/));
    expect((await savedOpinion(FLAT_TRACKER, member.userId))!.tags).not.toHaveProperty('construction');
  });

  it('changes one thing without losing the rest', async () => {
    const id = await post();
    const before = await savedOpinion(FLAT_TRACKER, member.userId);
    const { user } = renderApp(`/board/${FLAT_TRACKER}`);
    await user.press(await screen.findByTestId('edit-opinion'));
    expect(await screen.findByText('Meh.')).toBeTruthy();
    await user.press(screen.getAllByTestId('star-5').at(-1)!);
    await user.press(screen.getByTestId('post'));
    await waitFor(async () => {
      expect(await savedOpinion(FLAT_TRACKER, member.userId)).toEqual({ ...before, id, scores: { ...before!.scores, overall_rating: 5 } });
    });
  });

  it('acknowledges a missing board is private and rates it without uploading a photo', async () => {
    const name = `E2E ${Date.now()}`;
    const { user } = renderApp('/');
    await user.press(await screen.findByTestId('bar-rate'));
    await user.type(await screen.findByTestId('find-board'), name);
    await user.press(await screen.findByTestId('add-board'));
    await user.type(await screen.findByTestId('new-shaper'), 'Christenson');
    await user.clear(screen.getByTestId('new-model'));
    await user.type(screen.getByTestId('new-model'), 'tracker');
    expect((await screen.findAllByTestId(`pick-${FLAT_TRACKER}`)).length).toBeGreaterThan(0);
    await user.clear(screen.getByTestId('new-model'));
    await user.type(screen.getByTestId('new-model'), name);
    await user.press(screen.getByTestId('pick-GUN'));
    expect(screen.getByTestId('add-it')).toBeDisabled();
    await user.press(screen.getByTestId('ack-pending'));
    await user.press(screen.getByTestId('add-it'));

    await user.press(await screen.findByTestId('star-5'));
    expect(screen.queryByTestId('add-photo')).toBeNull();
    expect(screen.getByText('Only you can see this until Glidr checks the listing.')).toBeTruthy();
    await user.press(screen.getByTestId('post'));
    expect(await screen.findByText('Noted.')).toBeTruthy();

    const [{ id }] = await admin.select<{ id: string }>('boards', { select: 'id', name: `eq.${name}` });
    expect(await getBoard(visitor, id)).toBeNull();
    expect(await getBoard(supabase, id)).toMatchObject({ shaper: 'Christenson', type: 'GUN', pending: true, rating: 5 });
    await user.press(screen.getByTestId('done'));
    await user.type(await screen.findByTestId('search'), name);
    expect(await screen.findByTestId(`board-${id}`)).toBeTruthy();
    await user.press(screen.getByTestId('bar-you'));
    await user.press(await screen.findByTestId('settings'));
    await user.press(await screen.findByTestId('sign-out'));
    await screen.findByTestId('sign-in');
    await user.press(screen.getByTestId('bar-boards'));
    await user.type(await screen.findByTestId('search'), name);
    expect(await screen.findByText(`No “${name}” yet.`)).toBeTruthy();
    expect(screen.queryByTestId(`board-${id}`)).toBeNull();
    await admin.delete('opinions', { board_id: `eq.${id}` });
    await admin.delete('boards', { id: `eq.${id}` });
  });

  it('rates fins that are missing, changes the words, and deletes it', async () => {
    const name = `Keel ${Date.now()}`;
    const { user } = renderApp('/fins');
    await user.press(await screen.findByTestId('add-missing-fin'));
    await user.type(await screen.findByTestId('find-fin'), name);
    await user.press(await screen.findByTestId('add-fin'));
    await user.type(await screen.findByTestId('new-fin-maker'), 'True Ames');
    expect(screen.getByTestId('use-fin')).toBeDisabled();
    await user.press(screen.getByTestId('ack-pending'));
    await user.press(screen.getByTestId('use-fin'));
    await user.press(await screen.findByTestId('fin-star-5'));
    expect(screen.getByText('Only you can see this until Glidr checks the listing.')).toBeTruthy();
    await user.type(screen.getByTestId('fin-text'), 'Drive for days.');
    await user.press(screen.getByTestId('post-fin'));

    await user.type(await screen.findByTestId('search-fins'), name);
    await user.press(await screen.findByText(name));
    expect(await screen.findByText('You gave them 5 stars')).toBeTruthy();
    expect(screen.getByText('Drive for days.')).toBeTruthy();
    await user.press(screen.getByText('Edit'));
    await user.press(await screen.findByTestId('fin-star-3'));
    await user.press(screen.getByTestId('post-fin'));
    expect(await screen.findByText('You gave them 3 stars')).toBeTruthy();
    expect(screen.getByText('Drive for days.')).toBeTruthy();
    await user.press(screen.getByTestId('delete-fin-opinion'));
    await user.press(screen.getByTestId('confirm-delete-fin-opinion'));
    expect(await screen.findByText("No ratings yet")).toBeTruthy();
    await admin.delete('fins', { name: `eq.${name}` });
  });

  it('votes, changes their mind, and takes it back', async () => {
    const { user } = renderApp(`/board/${HYPTO_KRYPTO}`);
    await user.press(await screen.findByTestId(`up-${HYPTO_OPINION}`));
    await waitFor(async () => expect(await savedVote(HYPTO_OPINION, member.userId)).toBe(1));
    await user.press(screen.getByTestId(`down-${HYPTO_OPINION}`));
    await waitFor(async () => expect(await savedVote(HYPTO_OPINION, member.userId)).toBe(-1));
    await user.press(screen.getByTestId(`down-${HYPTO_OPINION}`));
    await waitFor(async () => expect(await savedVote(HYPTO_OPINION, member.userId)).toBeUndefined());
  });

  it('keeps working after the session refreshes', async () => {
    const { user } = renderApp(`/board/${HYPTO_KRYPTO}`);
    await screen.findByTestId(`up-${HYPTO_OPINION}`);
    const realNow = Date.now;
    jest.spyOn(Date, 'now').mockImplementation(() => realNow() + 2 * 3_600_000);
    await user.press(screen.getByTestId(`up-${HYPTO_OPINION}`));
    await waitFor(async () => expect(await savedVote(HYPTO_OPINION, member.userId)).toBe(1));
  });

  it('rates a board they sold, and buys it back', async () => {
    const { user } = renderApp(`/board/${FLAT_TRACKER}`);
    await user.press(await screen.findByTestId('star-4'));
    await user.press(await screen.findByTestId('owned-before'));
    await user.press(screen.getByTestId('post'));
    expect(await screen.findByText('Noted.')).toBeTruthy();
    await user.press(screen.getByTestId('done'));
    await user.press(screen.getByTestId('bar-you'));
    expect(await screen.findByText('Quiver 0')).toBeTruthy();
    await user.press(screen.getByTestId('quiver-past'));
    await user.press(await screen.findByTestId(/^owned-.*-now$/));
    expect(await screen.findByText('Quiver 1')).toBeTruthy();
    expect(screen.getByText('Past 0')).toBeTruthy();
  });

  it('deletes an opinion from their quiver', async () => {
    await post();
    const { user } = renderApp('/');
    await user.press(await screen.findByTestId('bar-you'));
    expect(await screen.findByText('Original words.')).toBeTruthy();
    await user.press(screen.getByTestId('delete-opinion'));
    await user.press(screen.getByTestId('confirm-delete-opinion'));
    await waitFor(() => expect(screen.queryByText('Original words.')).toBeNull());
    expect(await savedOpinion(FLAT_TRACKER, member.userId)).toBeUndefined();
  });

  it('downloads their own ZIP and releases the private download when settings closes', async () => {
    const originals = { Blob: globalThis.Blob, URL: globalThis.URL };
    Object.assign(globalThis, { Blob, URL });
    const dir = mkdtempSync(join(tmpdir(), 'glidr-web-'));
    const { user, unmount } = renderApp('/you');
    try {
      await user.press(await screen.findByTestId('settings'));
      await user.press(await screen.findByTestId('download-data'));
      const { props } = await screen.findByTestId('save-zip');
      expect(props.hrefAttrs.download).toBe('glidr.zip');
      const archive = resolveObjectURL(props.href)!;
      const path = join(dir, 'glidr.zip');
      writeFileSync(path, new Uint8Array(await archive.arrayBuffer()));
      expect(JSON.parse(execFileSync('unzip', ['-p', path, 'account.json'], { encoding: 'utf8' })).account).toMatchObject({ id: member.userId, email: member.email });
      await user.press(screen.getByTestId('sheet-close'));
      await waitFor(() => expect(resolveObjectURL(props.href)).toBeUndefined());
    } finally { unmount(); rmSync(dir, { recursive: true, force: true }); Object.assign(globalThis, originals); }
  });

  it('shares exact size only while opted in', async () => {
    const { user } = renderApp('/you');
    await user.press(await screen.findByTestId('settings'));
    await user.type(await screen.findByTestId('my-height'), '178 cm');
    await user.press(screen.getByTestId('share-size'));
    await user.press(screen.getByTestId('save-me'));
    expect(await screen.findByText(/178 cm/)).toBeTruthy();
    expect((await getSurferPage(visitor, member.userId))?.surfer.height).toBe('178 cm');
    await user.press(screen.getByTestId('settings'));
    await user.press(await screen.findByTestId('share-size'));
    await user.press(screen.getByTestId('save-me'));
    await waitFor(() => expect(screen.queryByTestId('save-me')).toBeNull());
    expect((await getSurferPage(visitor, member.userId))?.surfer.height).toBeUndefined();
    await user.press(screen.getByTestId('settings'));
    expect(await screen.findByDisplayValue('178 cm')).toBeTruthy();
  });

  it('reports an opinion, hides its author, and unblocks them in settings', async () => {
    const { user } = renderApp(`/board/${HYPTO_KRYPTO}`);
    await user.press(await screen.findByTestId(`report-${HYPTO_OPINION}`));
    expect(await screen.findByTestId('confirm-safety')).toBeDisabled();
    await user.type(screen.getByTestId('report-reason'), 'Please check this opinion.');
    await user.press(screen.getByTestId('confirm-safety'));
    expect(await screen.findByText('Report sent to Glidr for review.')).toBeTruthy();
    expect(await supabase.select('reports', { select: 'kind,target_id,reason', user_id: `eq.${member.userId}` })).toEqual([{ kind: 'board', target_id: HYPTO_OPINION, reason: 'Please check this opinion.' }]);
    await user.press(screen.getByTestId(`block-${HYPTO_OPINION}`));
    await user.press(await screen.findByTestId('confirm-safety'));
    await screen.findByTestId('compare');
    await waitFor(() => expect(screen.queryByTestId(`opinion-${HYPTO_OPINION}`)).toBeNull());
    await user.press(screen.getByTestId('bar-you'));
    await user.press(await screen.findByTestId('settings'));
    await user.press(await screen.findByTestId(`unblock-${SALTY_DAWG}`));
    expect(await screen.findByText('No blocked surfers.')).toBeTruthy();
    await user.press(screen.getByTestId('sheet-close'));
    await user.press(screen.getByTestId('bar-boards'));
    await user.type(await screen.findByTestId('search'), 'hypto krypto');
    await user.press(await screen.findByTestId(`board-${HYPTO_KRYPTO}`));
    expect(await screen.findByTestId(`opinion-${HYPTO_OPINION}`)).toBeTruthy();
  });

  it('reports the fin opinion and its author as distinct targets', async () => {
    const { user } = renderApp(`/fin/${PERFORMER}`);
    const opinion = (await getFinPage(visitor, PERFORMER))!.opinions.find(({ userId }) => userId === SALTY_DAWG)!;
    await user.press(await screen.findByTestId(`report-${opinion.id}`));
    await user.type(await screen.findByTestId('report-reason'), 'Please review this fin opinion.');
    await user.press(screen.getByTestId('confirm-safety'));
    await screen.findByText('Report sent to Glidr for review.');
    await user.press(screen.getByText(opinion.username));
    await user.press(await screen.findByTestId(`report-${SALTY_DAWG}`));
    await user.type(await screen.findByTestId('report-reason'), 'Please review this profile.');
    await user.press(screen.getByTestId('confirm-safety'));
    await waitFor(() => expect(screen.queryByTestId('confirm-safety')).toBeNull());
    expect(await supabase.select('reports', { select: 'kind,target_id', user_id: `eq.${member.userId}`, order: 'kind' })).toEqual([
      { kind: 'fin', target_id: opinion.id }, { kind: 'surfer', target_id: SALTY_DAWG },
    ]);
  });

  it('lets a surfer correct rejected text without losing the rating', async () => {
    const { user } = renderApp(`/board/${FLAT_TRACKER}`);
    await user.press(await screen.findByTestId('star-4'));
    await user.type(await screen.findByTestId('opinion-text'), 'See https://spam.example');
    await user.press(screen.getByTestId('post'));
    expect(await screen.findByText(/Glidr couldn’t accept that text/)).toBeTruthy();
    expect(screen.getByDisplayValue('See https://spam.example')).toBeTruthy();
    await user.clear(screen.getByTestId('opinion-text'));
    await user.type(screen.getByTestId('opinion-text'), 'Fun on a small day.');
    await user.press(screen.getByTestId('post'));
    expect(await screen.findByText('Noted.')).toBeTruthy();
    expect(await savedOpinion(FLAT_TRACKER, member.userId)).toMatchObject({ text: 'Fun on a small day.', scores: { overall_rating: 4 } });
  });

  it('deletes their account', async () => {
    const { user } = renderApp('/you');
    await user.press(await screen.findByTestId('settings'));
    await user.press(await screen.findByTestId('delete-account'));
    await user.press(screen.getByTestId('cancel-delete'));
    expect(await userExists(member.userId)).toBe(true);
    await user.press(await screen.findByTestId('delete-account'));
    await user.press(screen.getByTestId('confirm-delete'));
    expect(await screen.findByText('Your account was deleted.')).toBeTruthy();
    expect(await screen.findByTestId('sign-in')).toBeTruthy();
    expect(screen.getByText('Your quiver is empty')).toBeTruthy();
    expect(await supabase.session()).toBeNull();
    expect(await userExists(member.userId)).toBe(false);
  });
});
