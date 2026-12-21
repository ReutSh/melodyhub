import { useCallback } from 'react';
import { useParams } from 'react-router';
import { BackLabelProvider } from '../../components/BackLabelProvider';
import { BackLink } from '../../components/BackLink';
import { PostCard } from '../../components/PostCard';
import { Skeleton } from '../../components/Skeleton';
import { useAsync } from '../../hooks/useAsync';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useScrollRestoreWhenReady } from '../../hooks/useScrollRestoreWhenReady';
import { useCurrentUserId } from '../../hooks/useCurrentUserId';
import { commentActions, getPostById, setPostLiked, setPostShared } from '../../services';
import { NotFoundPage } from '../NotFoundPage';
import styles from './PostPage.module.css';

/** /posts/:postId: one post with all its media and comments (specs/stage-1.md §3, §12.7). */
export function PostPage() {
  const currentUserId = useCurrentUserId();
  const { postId = '' } = useParams();
  const loadPost = useCallback(() => getPostById(postId), [postId]);
  const result = useAsync(loadPost);
  // undefined while loading, null when there's no such post.
  const post = result.data;
  useScrollRestoreWhenReady(result.status === 'success');

  let title = 'Post'; // while loading
  if (post) title = `${post.author.name}’s post`;
  else if (post === null) title = 'Not found';
  // Set every title here: this effect runs after NotFoundPage's and would overwrite it.
  useDocumentTitle(title);

  // Let the route's errorElement show the error, inside the layout (specs/stage-1.md §10).
  if (result.status === 'error') throw result.error;

  if (post === null) {
    return <NotFoundPage thing="post" />;
  }

  return (
    <BackLabelProvider label="this post">
      <div className={styles.page}>
        {/* Context-aware: back to wherever the post was opened from (specs/stage-1-improvements.md §5). */}
        <BackLink />

        {/* Visually hidden: the card's author line already shows the name. Present while loading too. */}
        <h1 className="visually-hidden">{title}</h1>

        {post ? (
          <PostCard
            post={post}
            variant="full"
            onLikeChange={setPostLiked}
            onShareChange={setPostShared}
            commentActions={commentActions}
            currentUserId={currentUserId}
          />
        ) : (
          <Skeleton variant="post" count={1} label="Loading the post…" />
        )}
      </div>
    </BackLabelProvider>
  );
}
