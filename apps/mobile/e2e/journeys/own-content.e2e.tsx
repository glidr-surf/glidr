import { Alert } from 'react-native';
import { act, screen, waitFor } from '@testing-library/react-native';
import { submitOpinion } from '@glidr/data';
import { supabase } from '../../src/lib/supabase';
import { renderApp } from '../support/renderApp';
import { createTestUser, signInSingleton, cleanupUser, type TestUser } from '../support/auth';
import { serviceClient } from '../support/db';
import { fetchUserOpinion } from '../support/readback';
import { FLAT_TRACKER } from '../support/fixtures';

let user: TestUser;
let alertSpy: jest.SpyInstance;
beforeEach(async () => {
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  user = await createTestUser();
  await signInSingleton(user);
});
afterEach(async () => {
  alertSpy.mockRestore();
  await cleanupUser(user);
});

// Press the destructive button of the native alert that is currently showing.
const confirmAlert = () =>
  act(async () => {
    const buttons = alertSpy.mock.calls.at(-1)![2];
    await buttons.find((b: { style?: string }) => b.style === 'destructive').onPress();
  });

const post = () =>
  submitOpinion(supabase, {
    boardId: FLAT_TRACKER,
    text: 'Original words.',
    scores: { overall_rating: 2, buy_again: 0, speed: 7 },
    tags: { vibe_tag: ['HIPSTER SLED'], board_length: [`6'4½"`], fin_setup: ['TWIN'] },
  });

describe('your own opinion and account', () => {
  it('rating a board again edits the opinion and keeps the details you did not touch', async () => {
    const id = await post();
    const { user: ue } = renderApp(`/rate-flow?boardId=${FLAT_TRACKER}`);

    await waitFor(() => expect(screen.getByText('Meh.')).toBeTruthy()); // prefilled at 2 stars
    await ue.press(screen.getByTestId('rate-star-5'));
    await ue.press(screen.getByTestId('rate-next'));
    await waitFor(() => expect(screen.getByText('HIPSTER SLED')).toBeTruthy()); // prefilled vibe
    await ue.press(screen.getByTestId('rate-next'));
    await waitFor(() => expect(screen.getByTestId('buyagain-yes')).toBeTruthy());
    await ue.press(screen.getByTestId('buyagain-yes'));
    await waitFor(() => expect(screen.getByTestId('rate-finish')).toBeTruthy());
    await ue.press(screen.getByTestId('rate-finish'));

    await waitFor(async () => {
      const data = await fetchUserOpinion(FLAT_TRACKER, user.userId);
      expect(data).toHaveLength(1);
      expect(data[0].id).toBe(id);
      expect(data[0].text).toBe('Original words.');
      const scores = Object.fromEntries(data[0].opinion_scores.map((s) => [s.criterion, Number(s.value)]));
      expect(scores).toEqual({ overall_rating: 5, buy_again: 1, speed: 7 });
      const tags = Object.fromEntries(data[0].opinion_tags.map((t) => [t.tag_type, t.value]));
      expect(tags).toEqual({ vibe_tag: 'HIPSTER SLED', board_length: `6'4½"`, fin_setup: 'TWIN' });
    });
  });

  it('deletes your opinion from the board page', async () => {
    await post();
    const { user: ue } = renderApp(`/board/${FLAT_TRACKER}`);
    await waitFor(() => expect(screen.getByText('Original words.')).toBeTruthy());
    // The board can load before the signed-in user does; DELETE shows once both are in.
    await waitFor(() => expect(screen.getByText('DELETE')).toBeTruthy());
    await ue.press(screen.getByText('DELETE'));
    await confirmAlert();
    await waitFor(() => expect(screen.queryByText('Original words.')).toBeNull());
    expect(await fetchUserOpinion(FLAT_TRACKER, user.userId)).toEqual([]);
  });

  it('deletes your account from settings and signs you out', async () => {
    const { user: ue } = renderApp('/settings');
    await waitFor(() => expect(screen.getByText('DELETE ACCOUNT')).toBeTruthy());
    await ue.press(screen.getByText('DELETE ACCOUNT'));
    await confirmAlert();
    expect((await supabase.auth.getSession()).data.session).toBeNull();
    const { data } = await serviceClient().auth.admin.getUserById(user.userId);
    expect(data.user).toBeNull();
  });
});
