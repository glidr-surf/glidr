import { screen, waitFor } from '@testing-library/react-native';
import { getBoard, submitOpinion } from '@glidr/data';
import { supabase } from '../../src/lib/supabase';
import { cleanupUser, createTestUser, signInSingleton, userExists, type TestUser } from '../support/auth';
import { admin, visitor } from '../support/db';
import { FLAT_TRACKER, HYPTO_KRYPTO, HYPTO_OPINION, PERFORMER } from '../support/fixtures';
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
    tags: { board_length: [`6'4½"`], board_width: [`20 1/4"`], board_volume: ['33.8L'], fin_setup: ['TWIN'], fin: [PERFORMER] },
  });

describe('a member', () => {
  it('fills in every detail', async () => {
    const { user } = renderApp(`/board/${FLAT_TRACKER}`);
    await user.press(await screen.findByTestId('star-4'));
    await user.press(await screen.findByTestId('buy-yes'));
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
    await user.press(screen.getByTestId('post'));

    expect(await screen.findByText('Noted.')).toBeTruthy();
    expect(await savedOpinion(FLAT_TRACKER, member.userId)).toMatchObject({
      scores: { overall_rating: 4, buy_again: 1, speed: 7 },
      tags: {
        wave_size: ['HEAD HIGH'], wave_quality: ['FUN ONES'], fin_setup: ['TWIN'], fin: [PERFORMER], quiver_role: ['DAILY DRIVER'],
        board_length: [`6'4½"`], board_width: [`20 1/4"`], board_thickness: [`2 5/8"`], board_volume: ['33.8L'],
      },
    });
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

  it('adds a missing board and colours it in with their photo', async () => {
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
    await user.press(screen.getByTestId('add-it'));

    await user.press(await screen.findByTestId('star-5'));
    await user.press(screen.getByTestId('add-photo'));
    await user.press(await screen.findByTestId('use-photo'));
    await user.press(screen.getByTestId('post'));
    expect(await screen.findByText('Noted.')).toBeTruthy();

    const [{ id }] = await admin.select<{ id: string }>('boards', { select: 'id', name: `eq.${name}` });
    const board = await getBoard(visitor, id);
    expect(board).toMatchObject({ shaper: 'Christenson', type: 'GUN', rating: 5, photo: { ink: 'yellow', by: { username: member.username } } });
    expect((await fetch(board!.photo!.url)).status).toBe(200);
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
    await user.press(screen.getByTestId('use-fin'));
    await user.press(await screen.findByTestId('fin-star-5'));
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

  it('deletes their account', async () => {
    const { user } = renderApp('/you');
    await user.press(await screen.findByTestId('settings'));
    await user.press(await screen.findByTestId('delete-account'));
    await user.press(screen.getByTestId('confirm-delete'));
    expect(await screen.findByTestId('sign-in')).toBeTruthy();
    expect(screen.getByText('Your quiver is empty')).toBeTruthy();
    expect(await supabase.session()).toBeNull();
    expect(await userExists(member.userId)).toBe(false);
  });
});
