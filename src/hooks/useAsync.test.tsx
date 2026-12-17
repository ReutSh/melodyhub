import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useAsync } from './useAsync';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('useAsync', () => {
  it('reports loading, then success', async () => {
    const d = deferred<number>();
    const loader = () => d.promise;
    const { result } = renderHook(() => useAsync(loader));
    expect(result.current.status).toBe('loading');
    await act(async () => {
      d.resolve(42);
      await d.promise;
    });
    expect(result.current).toEqual({ status: 'success', data: 42, error: undefined });
  });

  it('reports an error when the loader rejects', async () => {
    const loader = () => Promise.reject(new Error('boom'));
    const { result } = renderHook(() => useAsync(loader));
    await waitFor(() => {
      expect(result.current.status).toBe('error');
    });
    expect(result.current.error?.message).toBe('boom');
  });

  it('wraps a non-Error rejection in an Error', async () => {
    const raw = deferred<number>();
    const loader = () => raw.promise;
    const { result } = renderHook(() => useAsync(loader));
    raw.reject('raw');
    await waitFor(() => {
      expect(result.current.status).toBe('error');
    });
    expect(result.current.error).toBeInstanceOf(Error);
    expect(result.current.error?.message).toBe('Request failed');
    expect(result.current.error?.cause).toBe('raw');
  });

  it('catches a synchronous throw from the loader', async () => {
    const throws = (): Promise<number> => {
      throw new Error('sync');
    };
    const { result } = renderHook(() => useAsync(throws));
    await waitFor(() => {
      expect(result.current.error?.message).toBe('sync');
    });
  });

  it('shows loading (never stale data) when the loader changes, and ignores the old result', async () => {
    const first = deferred<string>();
    const second = deferred<string>();
    const loaders = { a: () => first.promise, b: () => second.promise };
    const { result, rerender } = renderHook(({ key }: { key: 'a' | 'b' }) => useAsync(loaders[key]), {
      initialProps: { key: 'a' },
    });
    rerender({ key: 'b' });
    expect(result.current.status).toBe('loading');
    // The new result arrives first, then the old one: the late, stale result must not win.
    await act(async () => {
      second.resolve('new');
      await second.promise;
    });
    expect(result.current.data).toBe('new');
    await act(async () => {
      first.resolve('old');
      await first.promise;
    });
    expect(result.current.data).toBe('new');
  });

});
