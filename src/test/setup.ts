import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// Services simulate 300–700 ms of latency. Unit tests skip it (src/services/delay.test.ts tests it directly).
vi.mock('../services/delay', () => ({
  delay: () => Promise.resolve(),
  simulateWrite: () => Promise.resolve(),
  failureRate: () => 0,
}));

afterEach(() => {
  cleanup();
});
