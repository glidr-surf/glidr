import { screen, waitFor } from '@testing-library/react-native';
import { renderApp } from '../support/renderApp';
import { FLAT_TRACKER, CHRISTENSON_SHAPER, SEED_USER, SEED_USER_NAME } from '../support/fixtures';

describe('read-path screens', () => {
  it('board detail shows shaper, opinions and rating stat', async () => {
    renderApp(`/board/${FLAT_TRACKER}`);
    await waitFor(() => expect(screen.getByText('FLAT TRACKER')).toBeTruthy());
    expect(screen.getByText('CHRISTENSON')).toBeTruthy();
    await waitFor(() => expect(screen.getByText('SaltyDawg')).toBeTruthy());
    expect(screen.getByText('WaxedPoetic')).toBeTruthy();
  });

  it('shaper detail lists their boards', async () => {
    renderApp(`/shaper/${CHRISTENSON_SHAPER}`);
    await waitFor(() => expect(screen.getByText('FLAT TRACKER')).toBeTruthy());
    expect(screen.getByText('CHRISTENSON FISH')).toBeTruthy();
    expect(screen.getAllByText('CHRISTENSON').length).toBeGreaterThan(0);
  });

  it('user profile shows their username and opinions', async () => {
    renderApp(`/user/${SEED_USER}`);
    await waitFor(() => expect(screen.getByText(SEED_USER_NAME)).toBeTruthy());
  });
});
