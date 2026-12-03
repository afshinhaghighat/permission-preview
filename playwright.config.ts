import { defineConfig, devices } from '@playwright/test';

// Runs the acceptance checks against the production build of the demo,
// served under the same /permission-preview/ base path as GitHub Pages.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:4173/permission-preview/',
    trace: 'off',
    ...(process.env.PW_CHROMIUM_PATH ? { launchOptions: { executablePath: process.env.PW_CHROMIUM_PATH } } : {}),
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run build:demo && npm run preview:demo -- --base /permission-preview/',
    url: 'http://localhost:4173/permission-preview/',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
