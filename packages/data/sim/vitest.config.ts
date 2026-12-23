import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    root: __dirname,
    include: ['*.sim.ts'],
    testTimeout: 120_000,
    hookTimeout: 60_000,
  },
});
