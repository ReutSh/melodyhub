import { useId, useState } from 'react';
import { Link } from 'react-router';
import { useFromState } from '../../hooks/useFromState';
import type { PostWithDetails } from '../../types';
import { cx } from '../../utils/cx';
import { pluralize } from '../../utils/format';
import { CommentList } from '../CommentList';
import { ImageViewer } from '../ImageViewer';
import { Icon } from '../Icon';
import { LikeButton } from '../LikeButton';
import { MediaAttachment } from '../MediaAttachment';
import { PostComments } from '../PostComments';
import type { CommentActions } from '../PostComments';
import { PostHeader } from '../PostHeader';
import { ShareButton } from '../ShareButton';
import styles from './PostCard.module.css';

export interface PostCardProps {
  post: PostWithDetails;
  /** 'compact' (feed, profile): the whole card opens the post. 'full' (post page): all comments. */
  variant: 'compact' | 'full';
  /** Saves a like; the screen passes the service function (components never import services). */
  onLikeChange: (postId: string, liked: boolean) => Promise<{ liked: boolean; count: number }>;
  /** Saves a share. */
  onShareChange: (postId: string, shared: boolean) => Promise<{ shared: boolean; count: number }>;
  /** With these, comments can be written, edited and deleted; without, they're read-only. */
  commentActions?: CommentActions;
  currentUserId?: string;
}

export function PostCard({ post, variant, onLikeChange, onShareChange, commentActions, currentUserId }: PostCardProps) {
  const nameId = useId();
  // Tells the post page where its Back link should return to.
  const fromState = useFromState();
  const compact = variant === 'compact';
  const postPath = `/posts/${post.id}`;
  // Follows the post, and the comments posted or deleted on this card.
  const [commentCount, setCommentCount] = useState(post.commentCount);
  const [syncedCount, setSyncedCount] = useState(post.commentCount);
  if (syncedCount !== post.commentCount) {
    setSyncedCount(post.commentCount);
    setCommentCount(post.commentCount);
  }
  const commentsLabel = pluralize(commentCount, 'comment');
  // Compact cards show several photos as a grid of square tiles; the post page shows them full size.
  const images = post.media.filter((media) => media.type === 'image');
  const useImageGrid = compact && images.length > 1;
  // With the actions and the viewer, comments can be written; without, they're read-only.
  const writableComments =
    commentActions && currentUserId !== undefined ? (
      <PostComments
        postId={post.id}
        postAuthorId={post.authorId}
        postAuthorName={post.author.name}
        comments={post.comments}
        totalCount={post.commentCount}
        compact={compact}
        currentUserId={currentUserId}
        actions={commentActions}
        onCountChange={(delta) => {
          setCommentCount((count) => count + delta);
        }}
      />
    ) : null;

  return (
    <article className={cx(styles.card, compact && styles.compact)} aria-labelledby={nameId}>
      <PostHeader author={post.author} createdAt={post.createdAt} nameId={nameId} />

      {compact && (
        // "Stretched link": covers the card, so clicking anywhere opens the post.
        // Links, buttons and media sit above it and keep their own behavior.
        <Link to={postPath} state={fromState} className={styles.stretchedLink}>
          <span className="visually-hidden">Open post by {post.author.name}</span>
        </Link>
      )}

      {post.text && <p className={styles.text}>{post.text}</p>}

      {post.media.length > 0 && (
        <div className={styles.media}>
          {post.media
            .filter((media) => !(useImageGrid && media.type === 'image'))
            .map((media) => (
              <MediaAttachment key={media.id} media={media} />
            ))}
          {useImageGrid && (
            <div className={styles.imageGrid}>
              {images.map((image) => (
                <ImageViewer key={image.id} src={image.url} alt={image.alt} width={image.width} height={image.height} fit="cover" />
              ))}
            </div>
          )}
        </div>
      )}

      <div className={styles.actions}>
        <LikeButton
          liked={post.likedByCurrentUser}
          count={post.likeCount}
          onChange={(liked) => onLikeChange(post.id, liked)}
        />
        <ShareButton
          shared={post.sharedByCurrentUser}
          count={post.shareCount}
          canShare={post.canShare}
          onChange={(shared) => onShareChange(post.id, shared)}
        />
        {compact ? (
          <Link to={postPath} state={fromState} className={styles.commentCount}>
            <Icon name="comment" />
            <span>{commentsLabel}</span>
          </Link>
        ) : (
          <span className={styles.commentCount}>
            <Icon name="comment" />
            <span>{commentsLabel}</span>
          </span>
        )}
      </div>

      {compact ? (
        (writableComments ??
        (post.commentCount > 0 && <CommentList comments={post.comments} totalCount={post.commentCount} postId={post.id} />))
      ) : (
        <section className={styles.comments} aria-labelledby={`${nameId}-comments`}>
          <h2 id={`${nameId}-comments`} className={styles.commentsTitle}>
            Comments
          </h2>
          {writableComments ?? <CommentList comments={post.comments} totalCount={post.commentCount} />}
        </section>
      )}
    </article>
  );
}
