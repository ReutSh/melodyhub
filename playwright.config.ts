import { defineConfig } from '@playwright/test';

// Ports only the tests use, so a manual `npm run preview` (4173) is never tested by mistake.
const PORT = 4174;
/** A second build where every save fails (VITE_SIMULATE_FAILURE_RATE=1), for rollback tests. */
export const FAILING_PORT = 4175;
/** A third build with the demo tools (VITE_DEMO_TOOLS=true), for the user switcher and reset. */
export const DEMO_PORT = 4176;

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
  webServer: [
    {
      command: `npm run build && npm run preview -- --port ${String(PORT)} --strictPort`,
      url: `http://localhost:${String(PORT)}/feed`,
      reuseExistingServer: false,
      timeout: 180_000,
    },
    {
      // Vite only (no tsc), into its own folder, so the two builds never touch the same files.
      // --bypass-lock: Vite otherwise refuses a second preview of the same project.
      command: `npx vite build --outDir dist-failing && npx vite preview --outDir dist-failing --port ${String(FAILING_PORT)} --strictPort --bypass-lock`,
      url: `http://localhost:${String(FAILING_PORT)}/feed`,
      env: { VITE_SIMULATE_FAILURE_RATE: '1' },
      reuseExistingServer: false,
      timeout: 180_000,
    },
    {
      command: `npx vite build --outDir dist-demo && npx vite preview --outDir dist-demo --port ${String(DEMO_PORT)} --strictPort --bypass-lock`,
      url: `http://localhost:${String(DEMO_PORT)}/feed`,
      env: { VITE_DEMO_TOOLS: 'true' },
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
