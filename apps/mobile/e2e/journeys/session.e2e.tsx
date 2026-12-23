import { screen, waitFor } from '@testing-library/react-native';
import { renderApp } from '../support/renderApp';
import { createTestUser, signInSingleton, cleanupUser, type TestUser } from '../support/auth';
import { fetchUserVote } from '../support/readback';
import { VOTE_BOARD, VOTE_OPINION } from '../support/fixtures';

let user: TestUser;
beforeEach(async () => {
  user = await createTestUser();
  await signInSingleton(user);
});
afterEach(async () => {
  jest.restoreAllMocks();
  await cleanupUser(user);
});

describe('a signed-in session', () => {
  it('keeps working after the session refreshes', async () => {
    const { user: ue } = renderApp(`/board/${VOTE_BOARD}`);
    await waitFor(() => expect(screen.getByTestId(`opinion-${VOTE_OPINION}-upvote`)).toBeTruthy());

    const realNow = Date.now;
    jest.spyOn(Date, 'now').mockImplementation(() => realNow() + 2 * 3_600_000);

    await ue.press(screen.getByTestId(`opinion-${VOTE_OPINION}-upvote`));
    await waitFor(async () => expect((await fetchUserVote(VOTE_OPINION, user.userId))?.vote).toBe(1));
  });
});
