import { screen, waitFor } from '@testing-library/react-native';
import { supabase } from '../../src/lib/supabase';
import { renderApp } from '../support/renderApp';
import { CHRISTENSON, FLAT_TRACKER, HYPTO_KRYPTO, SALTY_DAWG } from '../support/fixtures';

beforeEach(() => supabase.signOut());

describe('looking around', () => {
  it('opens a board from the rack and shows what surfers said', async () => {
    const { user } = renderApp('/');
    await user.press(await screen.findByTestId(`board-${FLAT_TRACKER}`));
    expect(await screen.findByText('FLAT\nTRACKER')).toBeTruthy();
    expect(screen.getByText('Christenson')).toBeTruthy();
    expect(screen.getByText('WaxedPoetic')).toBeTruthy();
    expect(screen.getByTestId('rating')).toHaveTextContent('4.5');
  });

  it('finds boards by name', async () => {
    const { user } = renderApp('/');
    await user.type(await screen.findByTestId('search'), 'flat');
    await waitFor(() => {
      expect(screen.getByText('FLAT TRACKER')).toBeTruthy();
      expect(screen.queryByText('SPROUT')).toBeNull();
    });
  });

  it('offers a comparison when you type one', async () => {
    const { user } = renderApp('/');
    await user.type(await screen.findByTestId('search'), 'hypto vs flat tracker');
    await user.press(await screen.findByText('Compare HYPTO KRYPTO and FLAT TRACKER'));
    expect(await screen.findByText('HYPTO KRYPTO is looser.')).toBeTruthy();
  });

  it('compares from a board page', async () => {
    const { user } = renderApp(`/board/${HYPTO_KRYPTO}`);
    await user.press(await screen.findByTestId('compare'));
    await user.type(await screen.findByTestId('find-rival'), 'flat tracker');
    await user.press(await screen.findByTestId(`pick-${FLAT_TRACKER}`));
    expect(await screen.findByTestId('verdict')).toHaveTextContent('HYPTO KRYPTO is looser.');
  });

  it('plays a review from YouTube', async () => {
    const { user } = renderApp(`/board/${HYPTO_KRYPTO}`);
    await user.press(await screen.findByLabelText(/^Play the Noel Salas review/));
    expect(await screen.findByTestId(/^player-/)).toBeTruthy();
    expect(screen.getByLabelText(/^Play the Wooly TV review/)).toBeTruthy();
  });

  it("shows a shaper's boards", async () => {
    renderApp(`/shaper/${CHRISTENSON}`);
    expect(await screen.findByText('FLAT TRACKER')).toBeTruthy();
    expect(screen.getByText('CHRISTENSON FISH')).toBeTruthy();
  });

  it("shows a surfer's rack", async () => {
    renderApp(`/surfer/${SALTY_DAWG}`);
    expect(await screen.findByText('SaltyDawg')).toBeTruthy();
    expect(screen.getAllByText('HYPTO KRYPTO').length).toBeGreaterThan(0);
  });

  it('says so when a board does not exist', async () => {
    renderApp('/board/20000000-0000-0000-0000-0000000000ff');
    expect(await screen.findByText('That one went over the falls.')).toBeTruthy();
  });
});
