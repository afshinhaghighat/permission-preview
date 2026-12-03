import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

const src = (p: string) => fileURLToPath(new URL(`./src/${p}`, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^permission-preview\/react$/, replacement: src('react.tsx') },
      { find: /^permission-preview\/msw$/, replacement: src('msw.ts') },
      { find: /^permission-preview$/, replacement: src('index.ts') },
    ],
  },
  test: { include: ['test/**/*.test.{ts,tsx}'], environment: 'jsdom' },
});
