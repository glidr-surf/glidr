import { renderRouter } from 'expo-router/testing-library';
import { userEvent } from '@testing-library/react-native';

export function renderApp(initialUrl = '/') {
  const utils = renderRouter('./app', { initialUrl });
  const user = userEvent.setup();
  return { ...utils, user };
}
