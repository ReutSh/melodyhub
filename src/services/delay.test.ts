import { afterEach, describe, expect, it, vi } from 'vitest';

// The global test setup replaces delay with an instant version; test the real one here.
vi.unmock('./delay');
const { delay, failureRate, simulateWrite } = await import('./delay');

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

describe('failureRate', () => {
  it.each([
    [undefined, 0],
    ['', 0],
    ['0.25', 0.25],
    ['1', 1],
    ['5', 1],
    ['-1', 0],
    ['not a number', 0],
  ])('%s → %s', (raw, rate) => {
    expect(failureRate(raw)).toBe(rate);
  });
});

describe('simulateWrite', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  async function run(rate: number, random: number) {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(random);
    const result = simulateWrite(rate).then(
      () => 'ok',
      (error: unknown) => (error instanceof Error ? error.message : 'unknown'),
    );
    await vi.advanceTimersByTimeAsync(700);
    return result;
  }

  it('succeeds by default', async () => {
    expect(await run(0, 0)).toBe('ok');
  });

  it('fails on purpose with the given probability', async () => {
    expect(await run(0.5, 0.4)).toBe('Simulated network error');
    expect(await run(0.5, 0.6)).toBe('ok');
    expect(await run(1, 0.99)).toBe('Simulated network error');
  });
});

