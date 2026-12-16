import { useCallback } from 'react';
import { Link, useParams } from 'react-router';
import { Icon } from '../../components/Icon';
import { PostCard } from '../../components/PostCard';
import { Skeleton } from '../../components/Skeleton';
import { useAsync } from '../../hooks/useAsync';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getPostById } from '../../services';
import { NotFoundPage } from '../NotFoundPage';
import styles from './PostPage.module.css';

/** /posts/:postId: one post with all its media and comments (specs/stage-1.md §3, §12.7). */
export function PostPage() {
  const { postId = '' } = useParams();
  const loadPost = useCallback(() => getPostById(postId), [postId]);
  const result = useAsync(loadPost);
  // undefined while loading, null when there's no such post.
  const post = result.data;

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
    <div className={styles.page}>
      <Link to="/feed" className={styles.back}>
        <Icon name="back" />
        Back to the feed
      </Link>

      {/* Visually hidden: the card's author line already shows the name. Present while loading too. */}
      <h1 className="visually-hidden">{title}</h1>

      {post ? (
        <PostCard post={post} variant="full" />
      ) : (
        <Skeleton variant="post" count={1} label="Loading the post…" />
      )}
    </div>
  );
}
