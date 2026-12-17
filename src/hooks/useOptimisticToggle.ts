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
    // After unmount, saving still finishes (the user's choice must not be lost), but nothing re-renders.
    const ifMounted = (update: () => void) => {
      if (mountedRef.current) update();
    };
    ifMounted(() => {
      setPending(true);
    });
    commitRef.current(target).then(
      (saved) => {
        confirmedRef.current = saved;
        // The server's answer is newer than any props that arrived during this request.
        propsChangedInFlightRef.current = false;
        // Follow up only when the server did what was asked and the user has since changed their mind.
        // (If the server answered something else, that's the truth: adopt it rather than loop.)
        if (saved.active === target && intentRef.current !== saved.active) {
          send(intentRef.current);
          return;
        }
        pendingRef.current = false;
        intentRef.current = saved.active;
        ifMounted(() => {
          setPending(false);
          setShown(saved);
          setSynced(propsRef.current);
        });
      },
      () => {
        pendingRef.current = false;
        // Roll back to the newest known truth: props that arrived meanwhile, or the last confirmed state.
        if (propsChangedInFlightRef.current) confirmedRef.current = propsRef.current;
        propsChangedInFlightRef.current = false;
        // If the user has already toggled back to the saved state, nothing was lost: no error.
        const lostAChange = intentRef.current !== confirmedRef.current.active;
        intentRef.current = confirmedRef.current.active;
        ifMounted(() => {
          setPending(false);
          setShown(confirmedRef.current);
          setSynced(propsRef.current);
          if (lostAChange) setError(errorMessageRef.current);
        });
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
