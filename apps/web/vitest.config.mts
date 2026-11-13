import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Resolves the "@/..." alias declared in tsconfig.json.
  resolve: { tsconfigPaths: true },
  test: {
    // Same as the API. It also lets Testing Library clean up the page after
    // each test on its own.
    globals: true,
    // A browser-like page for the component tests.
    environment: 'jsdom',
    include: ['src/**/*.spec.{ts,tsx}'],
  },
});
