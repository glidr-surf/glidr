import { screen, waitFor } from '@testing-library/react-native';
import { renderApp } from '../support/renderApp';

describe('search', () => {
  it('filters boards by query', async () => {
    const { user } = renderApp('/');
    await waitFor(() => expect(screen.getByTestId('header-search')).toBeTruthy());
    await user.press(screen.getByTestId('header-search'));
    await waitFor(() => expect(screen.getByTestId('search-input')).toBeTruthy());

    await user.type(screen.getByTestId('search-input'), 'FLAT');

    await waitFor(() => {
      expect(screen.getByText('FLAT TRACKER')).toBeTruthy();
      expect(screen.queryByText('SPROUT')).toBeNull();
    });
  });
});
