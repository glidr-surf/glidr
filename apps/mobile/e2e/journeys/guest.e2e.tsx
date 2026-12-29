import { screen, waitFor } from '@testing-library/react-native';
import { getSurferPage, join, submitOpinion } from '@glidr/data';
import { supabase } from '../../src/lib/supabase';
import { cleanupUser, createTestUser, newEmail, signInOnScreen, signInSingleton } from '../support/auth';
import { admin, visitor } from '../support/db';
import { FLAT_TRACKER, HYPTO_KRYPTO, HYPTO_OPINION, PERFORMER, SALTY_DAWG } from '../support/fixtures';
import { savedOpinion, savedVote } from '../support/readback';
import { renderApp } from '../support/renderApp';

beforeEach(() => supabase.signOut());

describe('a guest', () => {
  it('rates first and signs in last', async () => {
    const { user } = renderApp(`/board/${FLAT_TRACKER}`);
    await user.press(await screen.findByTestId('star-4'));
    await user.type(await screen.findByTestId('opinion-text'), 'Glides like it should.', { skipBlur: true });
    expect(screen.queryByTestId('post')).toBeNull();
    await user.press(screen.getByTestId('finish-writing'));
    expect(screen.getByDisplayValue('Glides like it should.')).toBeVisible();
    await user.press(screen.getByTestId('buy-yes'));
    await user.press(screen.getByTestId('post'));
    expect(await screen.findByText(/13 or older and agree to the Terms/)).toBeTruthy();
    await signInOnScreen(user, newEmail());
    const name = `Renamed_${Date.now()}`;
    await user.clear(await screen.findByTestId('my-name'));
    await user.type(screen.getByTestId('my-name'), name);
    await user.type(screen.getByTestId('my-weight'), '76 kg');
    await user.press(screen.getByTestId('finish-signup'));
    expect(await screen.findByText('Noted.')).toBeTruthy();
    const { id: userId } = (await supabase.session())!.user;
    expect(await savedOpinion(FLAT_TRACKER, userId)).toMatchObject({ text: 'Glides like it should.', scores: { overall_rating: 4, buy_again: 1 } });
    expect((await join(supabase)).surfer).toMatchObject({ username: name, weight: '76 kg', shareSize: false });
    expect((await getSurferPage(visitor, userId))?.surfer.weight).toBeUndefined();
    await cleanupUser({ userId });
  });

  it('keeps what they said before when they turn out to have an account', async () => {
    const member = await createTestUser();
    await signInSingleton(member);
    await submitOpinion(supabase, { boardId: FLAT_TRACKER, text: 'Original words.', scores: { overall_rating: 2, speed: 7 }, tags: { fin_setup: ['TWIN'], construction: ['Custom EPS'] } });
    await supabase.signOut();

    const { user } = renderApp(`/board/${FLAT_TRACKER}`);
    await user.press(await screen.findByTestId('star-5'));
    await user.press(await screen.findByTestId('post'));
    await signInOnScreen(user, member.email);

    expect(await screen.findByText('Noted.')).toBeTruthy();
    expect(await savedOpinion(FLAT_TRACKER, member.userId)).toMatchObject({
      text: 'Original words.', scores: { overall_rating: 5, speed: 7 }, tags: { fin_setup: ['TWIN'], construction: ['Custom EPS'] },
    });
    await cleanupUser(member);
  });

  it('rates fins first and signs in last', async () => {
    const member = await createTestUser();
    const { user } = renderApp(`/fin/${PERFORMER}`);
    expect(await screen.findByTestId('fin-rating')).toHaveTextContent('4.5');
    await user.press(screen.getByTestId('star-3'));
    await user.type(await screen.findByTestId('fin-text'), 'Fine.', { skipBlur: true });
    expect(screen.queryByTestId('post-fin')).toBeNull();
    await user.press(screen.getByTestId('finish-writing'));
    expect(screen.getByDisplayValue('Fine.')).toBeVisible();
    await user.press(screen.getByTestId('post-fin'));
    await signInOnScreen(user, member.email);
    expect(await screen.findByText('You gave them 3 stars')).toBeTruthy();
    expect(screen.getByText('Fine.')).toBeTruthy();
    await cleanupUser(member);
  });

  it('has the vote they tapped counted after signing in', async () => {
    const member = await createTestUser();
    const { user } = renderApp(`/board/${HYPTO_KRYPTO}`);
    await user.press(await screen.findByTestId(`up-${HYPTO_OPINION}`));
    await signInOnScreen(user, member.email);
    await waitFor(async () => expect(await savedVote(HYPTO_OPINION, member.userId)).toBe(1));
    await cleanupUser(member);
  });

  it('puts a board on their wishlist after signing in, and takes it off again', async () => {
    const member = await createTestUser();
    const { user } = renderApp(`/board/${FLAT_TRACKER}`);
    await user.press(await screen.findByTestId('bookmark'));
    await signInOnScreen(user, member.email);
    expect(await screen.findByLabelText('Take off your wishlist')).toBeTruthy();
    await user.press(screen.getByTestId('bar-you'));
    await user.press(await screen.findByTestId('quiver-wishlist'));
    await user.press(await screen.findByTestId(`board-${FLAT_TRACKER}`));
    await user.press((await screen.findAllByTestId('bookmark')).at(-1)!);
    await waitFor(async () => expect(await admin.select('wishes', { select: 'board_id', user_id: `eq.${member.userId}` })).toEqual([]));
    await cleanupUser(member);
  });

  it('follows the surfer they tapped after signing in', async () => {
    const member = await createTestUser();
    const { user } = renderApp(`/surfer/${SALTY_DAWG}`);
    await user.press(await screen.findByTestId('follow'));
    await signInOnScreen(user, member.email);
    expect(await screen.findByText('Following')).toBeTruthy();
    await user.press(screen.getByTestId('follow'));
    expect(await screen.findByText('Follow')).toBeTruthy();
    await cleanupUser(member);
  });
});
