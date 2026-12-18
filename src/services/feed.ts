import type { FeedItem } from '../types';
import { delay } from './delay';
import { allOpportunityDetails } from './opportunities';
import { listFeedPosts } from './posts';

const createdAt = (item: FeedItem): number => Date.parse(item.kind === 'post' ? item.post.createdAt : item.opportunity.createdAt);

/** Posts and opportunities, merged newest first (specs/stage-1-improvements.md §8.2). */
export async function getFeed(): Promise<FeedItem[]> {
  await delay();
  const items: FeedItem[] = [
    ...listFeedPosts().map((post) => ({ kind: 'post' as const, post })),
    ...allOpportunityDetails().map((opportunity) => ({ kind: 'opportunity' as const, opportunity })),
  ];
  return items.sort((a, b) => createdAt(b) - createdAt(a));
}
