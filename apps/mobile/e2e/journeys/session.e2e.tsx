import { act, screen, waitFor } from '@testing-library/react-native';
import { renderApp } from '../support/renderApp';
import { createTestUser, signInSingleton, cleanupUser, type TestUser } from '../support/auth';
import { fetchUserVote } from '../support/readback';
import { supabase } from '../../src/lib/supabase';
import { VOTE_BOARD, VOTE_OPINION } from '../support/fixtures';

let user: TestUser;
beforeEach(async () => {
  user = await createTestUser();
  await signInSingleton(user);
});
afterEach(async () => {
  await cleanupUser(user);
});

describe('a signed-in session', () => {
  // supabase-js refreshes the session about hourly and when the app comes back to the front.
  it('keeps working after the session refreshes', async () => {
    const { user: ue } = renderApp(`/board/${VOTE_BOARD}`);
    await waitFor(() => expect(screen.getByTestId(`opinion-${VOTE_OPINION}-upvote`)).toBeTruthy());

    await act(async () => {
      const { error } = await supabase.auth.refreshSession();
      expect(error).toBeNull();
    });

    await ue.press(screen.getByTestId(`opinion-${VOTE_OPINION}-upvote`));
    await waitFor(async () => expect((await fetchUserVote(VOTE_OPINION, user.userId))?.vote).toBe(1));
  });
});
