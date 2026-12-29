import { screen } from '@testing-library/react-native';
import { supabase } from '../../src/lib/supabase';
import { cleanupUser, createTestUser, signInOnScreen } from '../support/auth';
import { renderApp } from '../support/renderApp';

it('keeps the guest’s appearance across visits and sign-in without saving a profile', async () => {
  await supabase.signOut();
  const guest = renderApp('/you');
  await guest.user.press(await screen.findByTestId('guest-settings'));
  expect(screen.getByRole('tab', { name: 'System', selected: true })).toBeVisible();
  expect(screen.queryByTestId('save-me')).toBeNull();
  await guest.user.press(screen.getByTestId('appearance-dark'));
  expect(screen.getByRole('tab', { name: 'Dark', selected: true })).toBeVisible();
  guest.unmount();

  const member = await createTestUser();
  const { user, unmount } = renderApp('/you');
  try {
    await user.press(await screen.findByTestId('guest-settings'));
    expect(screen.getByRole('tab', { name: 'Dark', selected: true })).toBeVisible();
    await user.press(screen.getByTestId('appearance-light'));
    await user.press(screen.getByTestId('sheet-close'));
    await user.press(screen.getByTestId('sign-in'));
    await signInOnScreen(user, member.email);
    await user.press(await screen.findByTestId('settings'));
    expect(await screen.findByTestId('save-me')).toBeVisible();
    expect(screen.getByRole('tab', { name: 'Light', selected: true })).toBeVisible();
    await user.press(screen.getByTestId('appearance-system'));
    await user.press(screen.getByTestId('sheet-close'));
    await user.press(screen.getByTestId('settings'));
    expect(screen.getByRole('tab', { name: 'System', selected: true })).toBeVisible();
  } finally {
    unmount();
    await cleanupUser(member);
  }
});
