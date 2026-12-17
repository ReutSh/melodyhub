import { Link } from 'react-router';
import type { CommentWithAuthor } from '../../types';
import { formatDuration } from '../../utils/format';
import { Avatar } from '../Avatar';
import { Timestamp } from '../Timestamp';
import styles from './CommentItem.module.css';

export interface CommentItemProps {
  comment: CommentWithAuthor;
}

export function CommentItem({ comment }: CommentItemProps) {
  const profilePath = `/users/${comment.author.id}`;
  return (
    <li className={styles.item}>
      <Avatar name={comment.author.name} src={comment.author.avatarUrl} size="sm" to={profilePath} decorative />
      <div className={styles.body}>
        <p className={styles.meta}>
          <Link to={profilePath} className={styles.name} title={comment.author.name}>
            {comment.author.name}
          </Link>
          <Timestamp iso={comment.createdAt} />
          {comment.atSeconds !== undefined && (
            <span className={styles.at}>
              <span className="visually-hidden">Feedback at </span>
              <span aria-hidden="true">at </span>
              {formatDuration(comment.atSeconds)}
            </span>
          )}
        </p>
        <p className={styles.text}>{comment.text}</p>
      </div>
    </li>
  );
}
