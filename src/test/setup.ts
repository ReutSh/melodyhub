import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { resetStore } from '../services/store';
import { MOCK_NOW } from './demo';

// Services simulate 300–700 ms of latency. Unit tests skip it (src/services/delay.test.ts tests it directly).
vi.mock('../services/delay', () => ({
  delay: () => Promise.resolve(),
  simulateWrite: () => Promise.resolve(),
  failureRate: () => 0,
}));

// jsdom has no showModal: open dialogs the simple way.
HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
  this.setAttribute('open', '');
};
HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
  this.removeAttribute('open');
};

// Every test starts from the same demo data, seeded at a fixed "now" (specs/stage-1.md §14.2).
beforeEach(() => {
  resetStore(MOCK_NOW);
});

afterEach(() => {
  cleanup();
});
