import { configure } from '@testing-library/react-native';

configure({ asyncUtilTimeout: 60_000 });

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);


jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true],
  isLoaded: () => true,
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: {}, NotificationFeedbackType: {},
}));

jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: false, assets: [{ uri: 'file:///board.jpg' }] })),
}));

jest.mock('../../src/lib/cutout', () => ({
  canCutOut: true,
  cutOut: jest.fn(async () => ({ ok: true, uri: 'data:image/png;base64,iVBORw0KGgo=', ink: 'yellow' })),
}));
