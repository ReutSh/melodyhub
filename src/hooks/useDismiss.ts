import { useEffect } from 'react';
import type { RefObject } from 'react';

/**
 * Closes a disclosure menu on Escape (focus back to its button), on a click outside it, or when
 * focus moves outside it.
 */
export function useDismiss(open: boolean, containerRef: RefObject<HTMLElement | null>, buttonRef: RefObject<HTMLElement | null>, close: () => void): void {
  useEffect(() => {
    if (!open) return;
    const container = containerRef.current;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      close();
      buttonRef.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !container?.contains(event.target)) close();
    };
    const onFocusOut = (event: FocusEvent) => {
      // relatedTarget is null when focus leaves the page or goes to a non-focusable spot: ignore that.
      if (event.relatedTarget instanceof Node && !container?.contains(event.relatedTarget)) close();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    container?.addEventListener('focusout', onFocusOut);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
      container?.removeEventListener('focusout', onFocusOut);
    };
  }, [open, containerRef, buttonRef, close]);
}
