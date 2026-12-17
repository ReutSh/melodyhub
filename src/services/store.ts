import { likes } from '../mocks/likes';
import { shares } from '../mocks/shares';
import type { Like, Share } from '../types';

/**
 * The in-memory "database" for things users can change in Stage 1. It starts as a copy of the
 * mocks, and changes last until the page reloads (specs/stage-1-improvements.md §2).
 * Stage 2 replaces it with API calls behind the same service functions.
 */
export const store: { likes: Like[]; shares: Share[] } = {
  likes: structuredClone([...likes]),
  shares: structuredClone([...shares]),
};

/** Restores the initial mock data. For tests only. */
export function resetStore(): void {
  store.likes = structuredClone([...likes]);
  store.shares = structuredClone([...shares]);
}
