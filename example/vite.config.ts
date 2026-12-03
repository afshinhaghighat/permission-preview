import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const src = (p: string) => fileURLToPath(new URL(`../src/${p}`, import.meta.url));

// The example imports the package by name; locally that resolves to ../src.
export default defineConfig({
  base: process.env.DEMO_BASE ?? '/',
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^permission-preview\/react$/, replacement: src('react.tsx') },
      { find: /^permission-preview\/msw$/, replacement: src('msw.ts') },
      { find: /^permission-preview$/, replacement: src('index.ts') },
    ],
  },
  build: { outDir: '../dist-demo', emptyOutDir: true, chunkSizeWarningLimit: 1000 },
});
