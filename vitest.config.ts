import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Юнит-тесты только для чистой логики в lib/: без DOM и без LiveKit.
export default defineConfig({
  resolve: {
    alias: {
      // import 'server-only' в серверных модулях lib/ (lib/test-support/server-only.ts)
      'server-only': fileURLToPath(new URL('./lib/test-support/server-only.ts', import.meta.url)),
    },
  },
  test: {
    include: ['lib/**/*.test.ts'],
    environment: 'node',
  },
});
