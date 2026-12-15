import { useEffect, useState } from 'react';

export type AsyncState<T> =
  | { status: 'loading'; data: undefined; error: undefined }
  | { status: 'success'; data: T; error: undefined }
  | { status: 'error'; data: undefined; error: Error };

const LOADING = { status: 'loading', data: undefined, error: undefined } as const;

interface Settled<T> {
  /** The loader this result belongs to; a different loader means the result is stale. */
  loader: () => Promise<T>;
  state: Exclude<AsyncState<T>, { status: 'loading' }>;
}

/**
 * Runs an async loader and tracks its state.
 *
 * Pass a memoized loader so it only re-runs when its inputs change:
 *
 *   const loadPost = useCallback(() => getPostById(postId), [postId]);
 *   const post = useAsync(loadPost);
 *
 * Results that arrive after unmount, or after the loader changed, are ignored,
 * and a changed loader reports 'loading' immediately (never stale data).
 * An inline (non-memoized) loader is a new function every render, so it refetches forever.
 */
export function useAsync<T>(loader: () => Promise<T>): AsyncState<T> {
  const [settled, setSettled] = useState<Settled<T> | null>(null);

  useEffect(() => {
    let ignore = false;
    // Promise.resolve().then(...) also turns a synchronous throw from the loader into an error state.
    Promise.resolve().then(loader).then(
      (data) => {
        if (!ignore) {
          setSettled({ loader, state: { status: 'success', data, error: undefined } });
        }
      },
      (error: unknown) => {
        if (!ignore) {
          const asError = error instanceof Error ? error : new Error('Request failed', { cause: error });
          setSettled({ loader, state: { status: 'error', data: undefined, error: asError } });
        }
      },
    );
    return () => {
      ignore = true;
    };
  }, [loader]);

  return settled?.loader === loader ? settled.state : LOADING;
}
