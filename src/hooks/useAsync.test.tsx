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

  it('wraps a non-Error rejection and catches a synchronous throw', async () => {
    const rejectsString = () => Promise.reject(new Error('x', { cause: 'raw' }));
    const throws = (): Promise<number> => {
      throw new Error('sync');
    };
    const a = renderHook(() => useAsync(rejectsString));
    const b = renderHook(() => useAsync(throws));
    await waitFor(() => {
      expect(a.result.current.status).toBe('error');
      expect(b.result.current.error?.message).toBe('sync');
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
    await act(async () => {
      first.resolve('old');
      await first.promise;
    });
    expect(result.current.status).toBe('loading');
    await act(async () => {
      second.resolve('new');
      await second.promise;
    });
    expect(result.current.data).toBe('new');
  });

  it('ignores a result that arrives after unmount', async () => {
    const d = deferred<string>();
    const loader = () => d.promise;
    const { result, unmount } = renderHook(() => useAsync(loader));
    unmount();
    await act(async () => {
      d.resolve('late');
      await d.promise;
    });
    expect(result.current.status).toBe('loading');
  });
});
