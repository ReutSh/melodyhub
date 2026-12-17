import { defineConfig } from '@playwright/test';

// A port only the tests use, so a manual `npm run preview` (4173) is never tested by mistake.
const PORT = 4174;

/**
 * Browser tests (npm run test:e2e) against the production build.
 * They use the installed Google Chrome (channel: 'chrome'), so no browser download is needed.
 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${String(PORT)}`,
    channel: 'chrome',
    viewport: { width: 375, height: 812 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `npm run build && npm run preview -- --port ${String(PORT)} --strictPort`,
    url: `http://localhost:${String(PORT)}/feed`,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
