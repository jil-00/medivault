import { defineConfig } from 'vitest/config';
import path from 'path';

// Kept separate from vite.config.ts: vitest bundles its own Vite copy and mixing
// the two config types breaks `tsc -b` on the PWA plugin.
export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    // Rules tests need the Firestore emulator; they run via `npm run test:rules`.
    exclude: ['**/node_modules/**', '**/dist/**', '**/*.rules.test.ts'],
  },
});
