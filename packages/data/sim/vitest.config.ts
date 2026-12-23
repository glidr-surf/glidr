import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    root: __dirname,
    include: [process.env.STAGING_URL ? '*.rehearsal.ts' : '*.sim.ts'],
    testTimeout: 120_000,
    hookTimeout: 60_000,
  },
});
