import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    globalSetup: ['tests/global-setup.ts'],
    setupFiles: ['tests/setup.ts'],
    // Integration tests share one Postgres test database, so run files serially.
    fileParallelism: false,
    testTimeout: 30_000,
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgres://workforce:workforce@127.0.0.1:5432/workforce_test',
      QUEUE_MODE: 'inline',
      AI_PROVIDER: 'offline',
      EMBEDDINGS_PROVIDER: 'offline',
      APP_URL: 'http://localhost:3000',
      RATE_LIMIT_DISABLED: '',
    },
  },
});
