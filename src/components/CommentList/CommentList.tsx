import { Link } from 'react-router';
import { useFromState } from '../../hooks/useFromState';
import type { CommentWithAuthor } from '../../types';
import { pluralize } from '../../utils/format';
import { CommentItem } from '../CommentItem';
import type { CommentItemProps } from '../CommentItem';
import { EmptyState } from '../EmptyState';
import styles from './CommentList.module.css';

export interface CommentListProps {
  comments: CommentWithAuthor[];
  /** All comments on the post, including any not passed in. */
  totalCount: number;
  /** When given and the list is truncated, shows a "View all N comments" link to the post. */
  postId?: string;
  /** Edit and Delete for the comments that allow them. */
  actionsFor?: (comment: CommentWithAuthor) => Pick<CommentItemProps, 'onEdit' | 'onDelete'>;
}

export function CommentList({ comments, totalCount, postId, actionsFor }: CommentListProps) {
  const fromState = useFromState();
  if (totalCount === 0) {
    return <EmptyState title="No comments yet" size="compact" />;
  }
  const hiddenCount = totalCount - comments.length;
  return (
    <div className={styles.wrapper}>
      <ul className={styles.list}>
        {comments.map((comment) => (
          <CommentItem key={comment.id} comment={comment} {...actionsFor?.(comment)} />
        ))}
      </ul>
      {postId && hiddenCount > 0 && (
        <Link to={`/posts/${postId}`} state={fromState} className={styles.viewAll}>
          View all {pluralize(totalCount, 'comment')}
        </Link>
      )}
    </div>
  );
}
