import { afterEach, describe, expect, it, vi } from 'vitest';

// The global test setup replaces delay with an instant version; test the real one here.
vi.unmock('./delay');
const { delay } = await import('./delay');

describe('delay', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  async function resolvesAt(random: number, ms: number) {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(random);
    let done = false;
    const pending = delay().then(() => {
      done = true;
    });
    await vi.advanceTimersByTimeAsync(ms - 1);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await pending;
    expect(done).toBe(true);
  }

  it('resolves after 300 ms at the lowest random value', async () => {
    await resolvesAt(0, 300);
  });

  it('resolves after 500 ms in the middle', async () => {
    await resolvesAt(0.5, 500);
  });

  it('resolves by 700 ms at the highest random value', async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.999999);
    let done = false;
    const pending = delay().then(() => {
      done = true;
    });
    await vi.advanceTimersByTimeAsync(700);
    await pending;
    expect(done).toBe(true);
  });
});
