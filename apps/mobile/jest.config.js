const CLOCK = [
  'Date', 'hrtime', 'nextTick', 'performance', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame',
  'requestIdleCallback', 'cancelIdleCallback', 'setImmediate', 'clearImmediate', 'setInterval', 'clearInterval',
  'setTimeout', 'clearTimeout',
];

module.exports = {
  preset: 'jest-expo',
  transformIgnorePatterns: [
    'node_modules/(?!(\\.pnpm|((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@unimodules/.*|unimodules|sentry-expo|native-base|react-native-svg|phosphor-react-native))',
  ],
  moduleNameMapper: {
    '^@glidr/data$': '<rootDir>/../../packages/data/dist/index.js',
  },
  globalSetup: '<rootDir>/e2e/support/env.ts',
  globalTeardown: '<rootDir>/e2e/support/stop.ts',
  setupFilesAfterEnv: ['<rootDir>/e2e/support/jest.setup.ts'],
  testMatch: ['<rootDir>/e2e/journeys/**/*.e2e.tsx'],
  testTimeout: 120_000,
  fakeTimers: { doNotFake: CLOCK },
};
