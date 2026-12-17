import { likes } from '../mocks/likes';
import { opportunities } from '../mocks/opportunities';
import { opportunityInterests } from '../mocks/opportunityInterests';
import { shares } from '../mocks/shares';
import type { Like, Opportunity, OpportunityInterest, Share } from '../types';

/**
 * The in-memory "database" for things users can change in Stage 1. It starts as a copy of the
 * mocks, and changes last until the page reloads (specs/stage-1-improvements.md §2).
 * Stage 2 replaces it with API calls behind the same service functions.
 */
export const store: {
  likes: Like[];
  shares: Share[];
  opportunities: Opportunity[];
  opportunityInterests: OpportunityInterest[];
} = {
  likes: structuredClone([...likes]),
  shares: structuredClone([...shares]),
  opportunities: structuredClone([...opportunities]),
  opportunityInterests: structuredClone([...opportunityInterests]),
};

/** Restores the initial mock data. For tests only. */
export function resetStore(): void {
  store.likes = structuredClone([...likes]);
  store.shares = structuredClone([...shares]);
  store.opportunities = structuredClone([...opportunities]);
  store.opportunityInterests = structuredClone([...opportunityInterests]);
}
