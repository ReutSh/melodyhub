import type { FeedItem, OpportunityWithDetails, PostWithDetails } from '../types';

/** The posts in a feed, in feed order. */
export const postsOf = (items: FeedItem[]): PostWithDetails[] => items.flatMap((item) => (item.kind === 'post' ? [item.post] : []));

/** The opportunities in a feed, in feed order. */
export const opportunitiesOf = (items: FeedItem[]): OpportunityWithDetails[] =>
  items.flatMap((item) => (item.kind === 'opportunity' ? [item.opportunity] : []));
