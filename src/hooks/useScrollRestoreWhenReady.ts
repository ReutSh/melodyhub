import { useLayoutEffect } from 'react';
import { NavigationType, useLocation, useNavigationType } from 'react-router';

/** Scroll position per history entry (location.key), saved when a screen is left. */
const savedPositions = new Map<string, number>();

/**
 * Restores the scroll position on Back/Forward once the screen's data has loaded.
 * React Router's <ScrollRestoration> restores right after navigation, while the screen still shows
 * a short skeleton, so the browser clamps the position. Screens call this with `ready` = data loaded.
 */
export function useScrollRestoreWhenReady(ready: boolean): void {
  const { key } = useLocation();
  const navigationType = useNavigationType();

  // Save on leaving. A layout-effect cleanup runs before the next screen's layout effects,
  // so the old position is still there.
  useLayoutEffect(
    () => () => {
      savedPositions.set(key, window.scrollY);
    },
    [key],
  );

  useLayoutEffect(() => {
    if (!ready || navigationType !== NavigationType.Pop) return;
    const y = savedPositions.get(key);
    if (y !== undefined) window.scrollTo(0, y);
  }, [ready, key, navigationType]);
}
