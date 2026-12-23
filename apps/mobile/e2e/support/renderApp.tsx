import { renderRouter } from 'expo-router/testing-library';
import { userEvent } from '@testing-library/react-native';

// Mount the REAL app/ route tree. renderRouter's first arg is a
// MockContextConfig; a directory string (relative to the mobile root) loads the
// real routes via require.context.
export function renderApp(initialUrl = '/') {
  const utils = renderRouter('./app', { initialUrl });
  // renderRouter switches to fake timers, which makes waitFor count simulated time and give up
  // after about a second. These journeys wait on a real database, so give them a real clock.
  jest.useRealTimers();
  const user = userEvent.setup();
  return { ...utils, user };
}
