import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { deferred } from '../test/deferred';
import { ERROR_VISIBLE_MS, useOptimisticToggle } from './useOptimisticToggle';
import type { ToggleState, UseOptimisticToggleOptions } from './useOptimisticToggle';

const MESSAGE = 'Couldn’t save your like. Try again.';

/** A commit function whose calls are recorded and settled by the test. */
function controlledCommit() {
  const calls: { target: boolean; settle: ReturnType<typeof deferred<ToggleState>> }[] = [];
  const commit = vi.fn((target: boolean) => {
    const settle = deferred<ToggleState>();
    calls.push({ target, settle });
    return settle.promise;
  });
  return { commit, calls };
}

function setup(initial: ToggleState, commit: UseOptimisticToggleOptions['commit']) {
  return renderHook((props: ToggleState) => useOptimisticToggle({ ...props, commit, errorMessage: MESSAGE }), {
    initialProps: initial,
  });
}

async function settle(fn: () => void) {
  await act(async () => {
    fn();
    await Promise.resolve();
  });
}

describe('useOptimisticToggle', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('updates immediately, then adopts the server’s answer', async () => {
    const { commit, calls } = controlledCommit();
    const { result } = setup({ active: false, count: 5 }, commit);
    act(() => {
      result.current.toggle();
    });
    expect(result.current).toMatchObject({ active: true, count: 6, pending: true });
    expect(commit).toHaveBeenCalledWith(true);
    // The server knows about another like that arrived meanwhile: its count wins.
    await settle(() => {
      calls[0]?.settle.resolve({ active: true, count: 8 });
    });
    expect(result.current).toMatchObject({ active: true, count: 8, pending: false, error: undefined });
  });

  it('rolls back and reports an error when saving fails, then clears the error', async () => {
    vi.useFakeTimers();
    const { commit, calls } = controlledCommit();
    const { result } = setup({ active: true, count: 3 }, commit);
    act(() => {
      result.current.toggle();
    });
    expect(result.current).toMatchObject({ active: false, count: 2 });
    await settle(() => {
      calls[0]?.settle.reject(new Error('offline'));
    });
    expect(result.current).toMatchObject({ active: true, count: 3, pending: false, error: MESSAGE });
    act(() => {
      vi.advanceTimersByTime(ERROR_VISIBLE_MS);
    });
    expect(result.current.error).toBeUndefined();
  });

  it('last intent wins: taps in flight send no duplicates, and one follow-up only if the intent changed', async () => {
    const { commit, calls } = controlledCommit();
    const { result } = setup({ active: false, count: 0 }, commit);
    act(() => {
      result.current.toggle(); // like
      result.current.toggle(); // unlike
      result.current.toggle(); // like again
    });
    expect(result.current).toMatchObject({ active: true, count: 1 });
    expect(commit).toHaveBeenCalledTimes(1);
    await settle(() => {
      calls[0]?.settle.resolve({ active: true, count: 1 });
    });
    // The final intent (liked) matches what was saved: no second request, no flicker.
    expect(commit).toHaveBeenCalledTimes(1);
    expect(result.current).toMatchObject({ active: true, count: 1, pending: false });

    act(() => {
      result.current.toggle(); // unlike
      result.current.toggle(); // like
      result.current.toggle(); // unlike: final intent differs from the request in flight
    });
    expect(commit).toHaveBeenCalledTimes(2);
    expect(calls[1]?.target).toBe(false);
    await settle(() => {
      calls[1]?.settle.resolve({ active: false, count: 0 });
    });
    expect(commit).toHaveBeenCalledTimes(2);
    expect(result.current).toMatchObject({ active: false, count: 0 });
  });

  it('sends the latest intent when it changed while a request was in flight', async () => {
    const { commit, calls } = controlledCommit();
    const { result } = setup({ active: false, count: 4 }, commit);
    act(() => {
      result.current.toggle(); // like (sent)
    });
    act(() => {
      result.current.toggle(); // unlike (queued as the intent)
    });
    expect(result.current).toMatchObject({ active: false, count: 4, pending: true });
    await settle(() => {
      calls[0]?.settle.resolve({ active: true, count: 5 });
    });
    // Still showing the latest intent, while the follow-up is saved.
    expect(result.current).toMatchObject({ active: false, count: 4, pending: true });
    expect(calls[1]?.target).toBe(false);
    await settle(() => {
      calls[1]?.settle.resolve({ active: false, count: 4 });
    });
    expect(result.current).toMatchObject({ active: false, count: 4, pending: false });
  });

  it('a failed follow-up rolls back to the last confirmed state', async () => {
    const { commit, calls } = controlledCommit();
    const { result } = setup({ active: false, count: 4 }, commit);
    act(() => {
      result.current.toggle();
    });
    act(() => {
      result.current.toggle();
    });
    await settle(() => {
      calls[0]?.settle.resolve({ active: true, count: 5 });
    });
    await settle(() => {
      calls[1]?.settle.reject(new Error('offline'));
    });
    // The like was saved, the unlike wasn't: show the saved like.
    expect(result.current).toMatchObject({ active: true, count: 5, error: MESSAGE });
  });

  it('adopts new props while idle, and ignores them while a request is pending', async () => {
    const { commit, calls } = controlledCommit();
    const { result, rerender } = setup({ active: false, count: 1 }, commit);
    rerender({ active: true, count: 9 });
    expect(result.current).toMatchObject({ active: true, count: 9 });

    act(() => {
      result.current.toggle(); // unlike: 8
    });
    rerender({ active: true, count: 20 }); // a refetch lands mid-request
    expect(result.current).toMatchObject({ active: false, count: 8 });
    await settle(() => {
      calls[0]?.settle.resolve({ active: false, count: 19 });
    });
    expect(result.current).toMatchObject({ active: false, count: 19 });
  });

  it('on failure, rolls back to props that arrived during the request', async () => {
    const { commit, calls } = controlledCommit();
    const { result, rerender } = setup({ active: false, count: 1 }, commit);
    act(() => {
      result.current.toggle();
    });
    rerender({ active: false, count: 7 });
    await settle(() => {
      calls[0]?.settle.reject(new Error('offline'));
    });
    expect(result.current).toMatchObject({ active: false, count: 7, error: MESSAGE });
  });

  it('never shows a negative count', () => {
    const { commit } = controlledCommit();
    const { result } = setup({ active: true, count: 0 }, commit);
    act(() => {
      result.current.toggle();
    });
    expect(result.current.count).toBe(0);
  });

  it('after unmount, still saves the latest intent (an undo made just before leaving isn’t lost)', async () => {
    const { commit, calls } = controlledCommit();
    const { result, unmount } = setup({ active: false, count: 0 }, commit);
    act(() => {
      result.current.toggle(); // like (sent)
      result.current.toggle(); // undo
    });
    unmount(); // the user opens another page
    await settle(() => {
      calls[0]?.settle.resolve({ active: true, count: 1 });
    });
    expect(commit).toHaveBeenCalledTimes(2);
    expect(calls[1]?.target).toBe(false);
  });

  it('a failed follow-up after props changed keeps the newer server answer', async () => {
    const { commit, calls } = controlledCommit();
    const { result, rerender } = setup({ active: false, count: 4 }, commit);
    act(() => {
      result.current.toggle(); // like (sent)
    });
    rerender({ active: false, count: 3 }); // an older refetch lands during request 1
    act(() => {
      result.current.toggle(); // undo (follow-up)
    });
    await settle(() => {
      calls[0]?.settle.resolve({ active: true, count: 6 });
    });
    await settle(() => {
      calls[1]?.settle.reject(new Error('offline'));
    });
    expect(result.current).toMatchObject({ active: true, count: 6, error: MESSAGE });
  });

  it('shows no error when the failed change was already undone', async () => {
    const { commit, calls } = controlledCommit();
    const { result } = setup({ active: false, count: 2 }, commit);
    act(() => {
      result.current.toggle(); // like (sent)
      result.current.toggle(); // undo: back to the saved state
    });
    await settle(() => {
      calls[0]?.settle.reject(new Error('offline'));
    });
    expect(result.current).toMatchObject({ active: false, count: 2, error: undefined });
    expect(commit).toHaveBeenCalledTimes(1);
  });

  it('adopts a server answer that differs from the request, without looping', async () => {
    const { commit, calls } = controlledCommit();
    const { result } = setup({ active: false, count: 0 }, commit);
    act(() => {
      result.current.toggle();
    });
    await settle(() => {
      calls[0]?.settle.resolve({ active: false, count: 0 }); // e.g. the server refused
    });
    expect(commit).toHaveBeenCalledTimes(1);
    expect(result.current).toMatchObject({ active: false, count: 0, pending: false });
  });

});
