import { BackLabelProvider } from '../../components/BackLabelProvider';
import { EmptyState } from '../../components/EmptyState';
import { PostCard } from '../../components/PostCard';
import { Skeleton } from '../../components/Skeleton';
import { useAsync } from '../../hooks/useAsync';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useScrollRestoreWhenReady } from '../../hooks/useScrollRestoreWhenReady';
import { getFeed, setPostLiked, setPostShared } from '../../services';
import type { FeedItem, PostWithDetails } from '../../types';
import styles from './FeedPage.module.css';

/**
 * Posts only, until the opportunity card arrives with the opportunities UI
 * (specs/stage-1-improvements.md §11, branch 7), which renders every feed item.
 */
const feedPosts = (items: FeedItem[]): PostWithDetails[] => items.flatMap((item) => (item.kind === 'post' ? [item.post] : []));

/** /feed: every post, newest first (specs/stage-1.md §3, §12.6). */
export function FeedPage() {
  useDocumentTitle('Feed');
  // getFeed is a stable module function, so it can be passed to useAsync without useCallback.
  const feed = useAsync(getFeed);
  useScrollRestoreWhenReady(feed.status === 'success');

  // Let the route's errorElement show the error, inside the layout (specs/stage-1.md §10).
  if (feed.status === 'error') throw feed.error;
  const posts = feed.status === 'success' ? feedPosts(feed.data) : [];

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
        ) : posts.length === 0 ? (
          <EmptyState title="No posts yet" message="When musicians share their work, you’ll see it here." />
        ) : (
          <ol className={styles.list} role="list" aria-label="Posts, newest first">
            {posts.map((post) => (
              <li key={post.id}>
                <PostCard post={post} variant="compact" onLikeChange={setPostLiked} onShareChange={setPostShared} />
              </li>
            ))}
          </ol>
        )}
      </section>
    </BackLabelProvider>
  );
}
