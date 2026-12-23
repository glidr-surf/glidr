import { screen, waitFor } from '@testing-library/react-native';
import { renderApp } from '../support/renderApp';
import { createTestUser, signInSingleton, cleanupUser, type TestUser } from '../support/auth';

let user: TestUser;
beforeEach(async () => {
  user = await createTestUser();
  await signInSingleton(user);
});
afterEach(async () => {
  await cleanupUser(user);
});

describe('profile', () => {
  it('profile tab shows the signed-in username', async () => {
    const { user: ue } = renderApp('/');

    await waitFor(() => expect(screen.getByTestId('tab-profile')).toBeTruthy());
    await ue.press(screen.getByTestId('tab-profile'));

    await waitFor(() => expect(screen.getByText(user.username.toUpperCase())).toBeTruthy());
    expect(screen.getByText('MAGIC BOARDS')).toBeTruthy();
  });
});
