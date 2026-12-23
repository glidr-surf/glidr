import { screen, waitFor } from '@testing-library/react-native';
import { renderApp } from '../support/renderApp';
import { FLAT_TRACKER } from '../support/fixtures';

describe('browse → board detail', () => {
  it('renders seeded boards and navigates to detail', async () => {
    const { user } = renderApp('/');
    await waitFor(() => expect(screen.getByText('FLAT TRACKER')).toBeTruthy());
    await user.press(screen.getByTestId(`board-tile-${FLAT_TRACKER}`));
    await waitFor(() => expect(screen.getByText('CHRISTENSON')).toBeTruthy());
  });
});
