import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    env: { NODE_ENV: 'test' },
    setupFiles: ['./tests/setup.js'],
    fileParallelism: false, // one in-memory MongoDB shared by all files
    testTimeout: 20000,
    hookTimeout: 120000,
  },
});
