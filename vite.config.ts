/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Unit and component tests (npm test). Browser tests live in e2e/ and run with Playwright.
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test/setup.ts'],
    restoreMocks: true,
    // CSS is stubbed out in tests, except the design tokens, which a contrast test reads as text.
    css: { include: [/tokens\.css/] },
  },
});
