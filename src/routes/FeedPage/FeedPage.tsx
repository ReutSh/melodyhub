import { BackLabelProvider } from '../../components/BackLabelProvider';
import { EmptyState } from '../../components/EmptyState';
import { OpportunityCard } from '../../components/OpportunityCard';
import { PostCard } from '../../components/PostCard';
import { Skeleton } from '../../components/Skeleton';
import { useAsync } from '../../hooks/useAsync';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useScrollRestoreWhenReady } from '../../hooks/useScrollRestoreWhenReady';
import { useCurrentUserId } from '../../hooks/useCurrentUserId';
import { commentActions, getFeed, opportunityActions, setPostLiked, setPostShared } from '../../services';
import type { FeedItem } from '../../types';
import styles from './FeedPage.module.css';

/** One feed entry. The `never` check makes TypeScript flag a new kind that isn't rendered. */
function FeedEntry({ item, currentUserId }: { item: FeedItem; currentUserId: string }) {
  switch (item.kind) {
    case 'post':
      return (
        <PostCard
          post={item.post}
          variant="compact"
          onLikeChange={setPostLiked}
          onShareChange={setPostShared}
          commentActions={commentActions}
          currentUserId={currentUserId}
        />
      );
    case 'opportunity':
      return (
        <OpportunityCard opportunity={item.opportunity} variant="compact" actions={opportunityActions} />
      );
    default: {
      const unknownKind: never = item;
      throw new Error(`Unknown feed item: ${JSON.stringify(unknownKind)}`);
    }
  }
}

const itemKey = (item: FeedItem): string => (item.kind === 'post' ? `post-${item.post.id}` : `opportunity-${item.opportunity.id}`);

/** /feed: posts and opportunities, newest first (specs/stage-1.md §3, specs/stage-1-improvements.md §8.2). */
export function FeedPage() {
  useDocumentTitle('Feed');
  const currentUserId = useCurrentUserId();
  // getFeed is a stable module function, so it can be passed to useAsync without useCallback.
  const feed = useAsync(getFeed);
  useScrollRestoreWhenReady(feed.status === 'success');

  // Let the route's errorElement show the error, inside the layout (specs/stage-1.md §10).
  if (feed.status === 'error') throw feed.error;

  // The <ol> has role="list" because Safari drops list semantics when list-style is none.
  return (
    <BackLabelProvider label="the feed">
      <section className={styles.feed} aria-labelledby="feed-title">
        <header className={styles.header}>
          <h1 id="feed-title">Feed</h1>
          <p className={styles.subtitle}>New music, rehearsals and collabs from the community.</p>
        </header>

        {feed.status === 'loading' ? (
          <Skeleton variant="post" count={3} label="Loading the feed…" />
        ) : feed.data.length === 0 ? (
          <EmptyState title="Nothing here yet" message="When musicians share their work or post an opportunity, you’ll see it here." />
        ) : (
          <ol className={styles.list} role="list" aria-label="Posts and opportunities, newest first">
            {feed.data.map((item) => (
              <li key={itemKey(item)}>
                <FeedEntry item={item} currentUserId={currentUserId} />
              </li>
            ))}
          </ol>
        )}
      </section>
    </BackLabelProvider>
  );
}
