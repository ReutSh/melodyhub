import { afterEach, describe, expect, it, vi } from 'vitest';

// The global test setup replaces delay with an instant version; test the real one here.
vi.unmock('./delay');
const { delay } = await import('./delay');

describe('delay', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('resolves between 300 and 700 ms', async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    let done = false;
    const pending = delay().then(() => {
      done = true;
    });
    await vi.advanceTimersByTimeAsync(499);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await pending;
    expect(done).toBe(true);
  });
});
