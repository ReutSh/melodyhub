import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

export interface ToggleState {
  active: boolean;
  count: number;
}

export interface UseOptimisticToggleOptions extends ToggleState {
  /** Saves the new state. Resolves with the server's truth; rejects on failure. */
  commit: (active: boolean) => Promise<ToggleState>;
  /** Shown (and announced) when saving fails, e.g. "Couldn’t save your like. Try again." */
  errorMessage: string;
}

export interface OptimisticToggle extends ToggleState {
  toggle: () => void;
  /** A request is in flight. */
  pending: boolean;
  /** Set briefly after a failed save, then cleared. */
  error: string | undefined;
}

/** How long a failure message stays up. */
export const ERROR_VISIBLE_MS = 4000;

/**
 * Optimistic on/off toggle with a count, for likes, shares and opportunity responses
 * (specs/stage-1-improvements.md §7).
 * - The UI updates immediately; the server's answer is then adopted, so counts never drift.
 * - On failure it rolls back to the last confirmed state and sets `error`.
 * - Last intent wins: taps while a request is in flight only change what's shown. When it settles,
 *   one more request is sent only if the latest intent differs from what the server confirmed.
 * - New `active`/`count` props (e.g. after a refetch) are adopted while nothing is pending.
 */
export function useOptimisticToggle({ active, count, commit, errorMessage }: UseOptimisticToggleOptions): OptimisticToggle {
  const [shown, setShown] = useState<ToggleState>({ active, count });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  // Adopt new props while idle (React's "adjust state when a prop changes" pattern).
  const [synced, setSynced] = useState<ToggleState>({ active, count });
  if (!pending && (synced.active !== active || synced.count !== count)) {
    setSynced({ active, count });
    setShown({ active, count });
  }

  // Refs for the async flow; written only in effects, handlers and promise callbacks.
  const confirmedRef = useRef<ToggleState>({ active, count });
  const intentRef = useRef(active);
  const pendingRef = useRef(false);
  const mountedRef = useRef(false);
  const commitRef = useRef(commit);
  const errorMessageRef = useRef(errorMessage);
  // The latest props, and whether they changed while a request was in flight.
  const propsRef = useRef<ToggleState>({ active, count });
  const propsChangedInFlightRef = useRef(false);

  useLayoutEffect(() => {
    commitRef.current = commit;
    errorMessageRef.current = errorMessage;
  });

  useLayoutEffect(() => {
    propsRef.current = { active, count };
    if (pendingRef.current) {
      propsChangedInFlightRef.current = true;
      return;
    }
    confirmedRef.current = { active, count };
    intentRef.current = active;
  }, [active, count]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => {
      setError(undefined);
    }, ERROR_VISIBLE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [error]);

  const send = useCallback(function send(target: boolean) {
    pendingRef.current = true;
    setPending(true);
    commitRef.current(target).then(
      (saved) => {
        if (!mountedRef.current) return;
        confirmedRef.current = saved;
        if (intentRef.current !== saved.active) {
          // The user changed their mind while this was in flight: save the latest intent.
          send(intentRef.current);
          return;
        }
        pendingRef.current = false;
        propsChangedInFlightRef.current = false;
        setPending(false);
        setShown(saved);
        // The server's answer is newer than any props that arrived meanwhile: don't adopt those.
        setSynced(propsRef.current);
      },
      () => {
        if (!mountedRef.current) return;
        pendingRef.current = false;
        // Roll back to the newest known truth: props that arrived meanwhile, or the last confirmed state.
        if (propsChangedInFlightRef.current) confirmedRef.current = propsRef.current;
        propsChangedInFlightRef.current = false;
        setPending(false);
        intentRef.current = confirmedRef.current.active;
        setShown(confirmedRef.current);
        setSynced(propsRef.current);
        setError(errorMessageRef.current);
      },
    );
  }, []);

  const toggle = useCallback(() => {
    const next = !intentRef.current;
    intentRef.current = next;
    const confirmed = confirmedRef.current;
    const delta = next === confirmed.active ? 0 : next ? 1 : -1;
    setShown({ active: next, count: Math.max(0, confirmed.count + delta) });
    setError(undefined);
    if (!pendingRef.current) send(next);
  }, [send]);

  return { ...shown, toggle, pending, error };
}
