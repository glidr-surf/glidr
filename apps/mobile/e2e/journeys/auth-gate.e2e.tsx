import { screen, waitFor } from '@testing-library/react-native';
import { renderApp } from '../support/renderApp';
import { supabase } from '../../src/lib/supabase';
import { FLAT_TRACKER } from '../support/fixtures';

beforeEach(async () => {
  await supabase.signOut();
});

describe('auth gate', () => {
  it('opens the auth modal when a logged-out user taps a protected action', async () => {
    const { user } = renderApp(`/board/${FLAT_TRACKER}`);

    await waitFor(() => expect(screen.getByText('RATE THIS BOARD')).toBeTruthy());
    await user.press(screen.getByText('RATE THIS BOARD'));

    await waitFor(() => expect(screen.getByText('JOIN THE LINEUP')).toBeTruthy());
    expect(screen.getByText(/drop your email/i)).toBeTruthy();
  });
});
