import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Named folders only: Mandrel's generated tree carries its own test files.
    include: ['{src,apps,packages,tests}/**/*.test.ts'],
    exclude: ['**/node_modules/**', '**/dist/**', '.worktrees/**'],
    environment: 'node',
  },
});
