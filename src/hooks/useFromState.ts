import { useContext, useMemo } from 'react';
import { useLocation } from 'react-router';
import type { FromState } from '../types';
import { BackLabelContext } from './backLabelContext';

/**
 * Router state for links that open a post (or, later, an opportunity) from this screen, so its
 * Back link can return here. Undefined outside a BackLabelProvider: those pages fall back to the feed.
 */
export function useFromState(): FromState | undefined {
  const { pathname, search } = useLocation();
  const label = useContext(BackLabelContext);
  return useMemo(() => (label ? { from: { pathname, search, label } } : undefined), [pathname, search, label]);
}
