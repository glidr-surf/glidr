import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { supabase } from '../../src/lib/supabase';
import { renderApp } from '../support/renderApp';
import { CHRISTENSON, FLAT_TRACKER, HYPTO_KRYPTO, PERFORMER, SALTY_DAWG } from '../support/fixtures';

beforeEach(() => supabase.signOut());

describe('looking around', () => {
  it('opens a board from the list and shows what surfers said', async () => {
    const { user } = renderApp('/');
    await user.press(await screen.findByTestId(`board-${FLAT_TRACKER}`));
    expect(await screen.findByText('WaxedPoetic')).toBeTruthy();
    expect(screen.getAllByText('Christenson').length).toBeGreaterThan(0);
    expect(screen.getByTestId('rating')).toHaveTextContent('4.5');
  });

  it('opens with a highlighted board, a few picks and the latest opinions, and swaps them on request', async () => {
    const { user } = renderApp('/');
    expect(await screen.findByTestId('highlight')).toBeTruthy();
    const shown = () => screen.getAllByTestId(/^pick-/).map(({ props }) => props.testID).join();
    const before = shown();
    expect(screen.getAllByTestId(/^latest-/)).toHaveLength(6);
    const press = async (): Promise<void> => {
      await user.press(screen.getByTestId('shuffle'));
      await waitFor(() => expect(shown()).not.toBe(before), { timeout: 2000 }).catch(press);
    };
    await press();
    await user.press(screen.getByTestId('type-Mid'));
    expect(screen.queryByTestId('highlight')).toBeNull();
    expect(await screen.findByTestId(`board-${FLAT_TRACKER}`)).toBeTruthy();
  });

  it('turns the highlights round without an end, and opens the one they tap', async () => {
    const { user } = renderApp('/');
    const list = await screen.findByTestId('highlights');
    const count = Number(screen.getByLabelText(/^1 of \d+$/).props.accessibilityLabel?.split(' of ')[1] ?? screen.getByLabelText(/^1 of \d+$/).props['aria-label'].split(' of ')[1]);
    const { x: start } = list.props.contentOffset;
    fireEvent.scroll(list, { nativeEvent: { contentOffset: { x: start - start / count, y: 0 } } });
    expect(await screen.findByLabelText(`${count} of ${count}`)).toBeTruthy();
    fireEvent.scroll(list, { nativeEvent: { contentOffset: { x: 2 * start, y: 0 } } });
    expect(await screen.findByLabelText(`1 of ${count}`)).toBeTruthy();
    await user.press(screen.getByTestId('highlight'));
    expect(await screen.findByTestId('compare')).toBeTruthy();
  });

  it('finds boards by name', async () => {
    const { user } = renderApp('/');
    await user.type(await screen.findByTestId('search'), 'flat');
    await waitFor(() => {
      expect(screen.getByText('FLAT TRACKER')).toBeTruthy();
      expect(screen.queryByText('SPROUT')).toBeNull();
    });
  });

  it('finds boards and their shaper despite a typo', async () => {
    const { user } = renderApp('/');
    await user.type(await screen.findByTestId('search'), 'cristensen');
    expect(await screen.findByText(/^Shaper .*2 boards$/)).toBeTruthy();
    expect(screen.getByText('FLAT TRACKER')).toBeTruthy();
    expect(screen.queryByText('SPROUT')).toBeNull();
  });

  it('filters by size and clears it again', async () => {
    const { user } = renderApp('/');
    await user.press(await screen.findByTestId('filter'));
    expect(await screen.findByText('Show 16 boards')).toBeTruthy();
    for (let press = 0; press < 8; press++) fireEvent(screen.getByTestId('thickness-from'), 'keyDown', { nativeEvent: { key: 'ArrowRight' } });
    expect(screen.getByTestId('span-thickness')).toHaveTextContent('3" and up');
    await user.press(await screen.findByText('Show 2 boards'));
    expect(await screen.findByText('SPROUT')).toBeTruthy();
    expect(screen.queryByTestId('highlight')).toBeNull();
    await user.press(screen.getByTestId('sort'));
    await user.press(screen.getByText('Controversial'));
    await user.press(screen.getByTestId('any-size'));
    expect(await screen.findByTestId('highlight')).toBeTruthy();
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

  it("shows a surfer's public opinions without revealing ownership or their wishlist", async () => {
    renderApp(`/surfer/${SALTY_DAWG}`);
    expect(await screen.findByText('SaltyDawg')).toBeTruthy();
    expect(screen.getAllByText('HYPTO KRYPTO').length).toBeGreaterThan(0);
    expect(screen.getByText('Public board opinions')).toBeTruthy();
    expect(screen.getByTestId('follow')).toBeTruthy();
    expect(screen.queryByTestId('quiver-now')).toBeNull();
    expect(screen.queryByTestId('quiver-past')).toBeNull();
    expect(screen.queryByText(/Tried it/)).toBeNull();
    expect(screen.queryByTestId('quiver-wishlist')).toBeNull();
  });

  it('goes straight to picking fins when asked for a favourite', async () => {
    const { user } = renderApp(`/board/${HYPTO_KRYPTO}`);
    await user.press(await screen.findByTestId('say-fins'));
    await user.press(await screen.findByTestId(`pick-fin-${PERFORMER}`));
    expect((await screen.findAllByText('FCS Performer')).length).toBeGreaterThan(0);
    expect(screen.getByText('Tap a star.')).toBeTruthy();
  });

  it("shows a board's favourite fins, and the boards those fins go in", async () => {
    const { user } = renderApp(`/board/${HYPTO_KRYPTO}`);
    await user.press(await screen.findByTestId(`fin-${PERFORMER}`));
    expect(await screen.findByText('Boards they go in')).toBeTruthy();
    expect(screen.getByTestId(`pick-${HYPTO_KRYPTO}`)).toBeTruthy();
  });

  it('says so when a board does not exist', async () => {
    renderApp('/board/20000000-0000-0000-0000-0000000000ff');
    expect(await screen.findByText('That one went over the falls.')).toBeTruthy();
  });
});
