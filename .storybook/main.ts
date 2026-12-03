import type { StorybookConfig } from '@storybook/react-vite';
import { fileURLToPath } from 'node:url';

const src = (p: string) => fileURLToPath(new URL(`../src/${p}`, import.meta.url));

const config: StorybookConfig = {
  framework: '@storybook/react-vite',
  stories: ['../stories/**/*.stories.tsx'],
  staticDirs: ['../example/public'],
  async viteFinal(cfg) {
    cfg.resolve ??= {};
    cfg.resolve.alias = [
      { find: /^permission-preview\/react$/, replacement: src('react.tsx') },
      { find: /^permission-preview\/msw$/, replacement: src('msw.ts') },
      { find: /^permission-preview$/, replacement: src('index.ts') },
    ];
    return cfg;
  },
};
export default config;
