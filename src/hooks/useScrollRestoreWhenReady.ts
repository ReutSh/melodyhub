import { useLayoutEffect } from 'react';
import { NavigationType, useLocation, useNavigationType } from 'react-router';

const STORAGE_KEY = 'melodyhub:scroll-positions';
/** Enough for any realistic Back/Forward run; older entries are dropped. */
const MAX_ENTRIES = 50;

/** Scroll position per history entry (location.key). Kept in sessionStorage, so it survives a refresh. */
function readPositions(): Map<string, number> {
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return new Map();
    return new Map(
      parsed.filter(
        (entry): entry is [string, number] =>
          Array.isArray(entry) && typeof entry[0] === 'string' && typeof entry[1] === 'number',
      ),
    );
  } catch {
    return new Map();
  }
}

function savePosition(key: string, y: number): void {
  const positions = readPositions();
  positions.delete(key); // re-insert, so the newest entries are kept when pruning
  positions.set(key, y);
  const entries = [...positions].slice(-MAX_ENTRIES);
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Storage full or blocked: restoring scroll is a nicety, so carry on without it.
  }
}

/**
 * Restores the scroll position on Back/Forward once the screen's data has loaded.
 * React Router's <ScrollRestoration> restores right after navigation, while the screen still shows
 * a short skeleton, so the browser clamps the position. Screens call this with `ready` = data loaded.
 *
 * Positions are recorded while the user scrolls a loaded screen, never during loading, so a
 * clamped position (from a shrinking skeleton) is never saved. If the user scrolls while a
 * returning screen is still loading, the saved position still wins once it's ready: acceptable,
 * because loading takes under a second.
 */
export function useScrollRestoreWhenReady(ready: boolean): void {
  const { key } = useLocation();
  const navigationType = useNavigationType();

  useLayoutEffect(() => {
    if (!ready || navigationType !== NavigationType.Pop) return;
    const y = readPositions().get(key);
    if (y !== undefined) window.scrollTo(0, y);
  }, [ready, key, navigationType]);

  // Record while scrolling (once per frame). The listener is removed during the commit that
  // leaves this entry, before the next screen's scroll events fire.
  useLayoutEffect(() => {
    if (!ready) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        savePosition(key, window.scrollY);
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
    };
  }, [ready, key]);
}
