import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import type { CommentWithAuthor } from '../../types';
import { formatDuration } from '../../utils/format';
import { Avatar } from '../Avatar';
import { CommentComposer } from '../CommentComposer';
import { Timestamp } from '../Timestamp';
import styles from './CommentItem.module.css';

export interface CommentItemProps {
  comment: CommentWithAuthor;
  /** Your own comment: Edit. */
  onEdit?: (text: string) => Promise<void>;
  /** Your own, or one on your post: Delete (the parent asks first). */
  onDelete?: () => void;
}

export function CommentItem({ comment, onEdit, onDelete }: CommentItemProps) {
  const profilePath = `/users/${comment.author.id}`;
  const [editing, setEditing] = useState(false);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const editButtonRef = useRef<HTMLButtonElement>(null);
  // Focus moves into the editor when it opens, and back to Edit when it closes.
  const wasEditing = useRef(false);
  useEffect(() => {
    if (editing) editorRef.current?.focus();
    else if (wasEditing.current) editButtonRef.current?.focus();
    wasEditing.current = editing;
  }, [editing]);

  return (
    <li className={styles.item}>
      <Avatar name={comment.author.name} src={comment.author.avatarUrl} size="sm" to={profilePath} decorative />
      <div className={styles.body}>
        <p className={styles.meta}>
          <Link to={profilePath} className={styles.name} title={comment.author.name}>
            {comment.author.name}
          </Link>
          <Timestamp iso={comment.createdAt} />
          {comment.editedAt && <span className={styles.edited}>(edited)</span>}
          {comment.atSeconds !== undefined && (
            <span className={styles.at}>
              <span className="visually-hidden">Feedback at </span>
              <span aria-hidden="true">at </span>
              {formatDuration(comment.atSeconds)}
            </span>
          )}
        </p>
        {editing && onEdit ? (
          <CommentComposer
            label="Edit your comment"
            initialText={comment.text}
            submitLabel="Save"
            busyLabel="Saving…"
            textareaRef={editorRef}
            onCancel={() => {
              setEditing(false);
            }}
            onSubmit={async (text) => {
              await onEdit(text);
              setEditing(false);
            }}
          />
        ) : (
          <p className={styles.text}>{comment.text}</p>
        )}
        {!editing && (onEdit !== undefined || onDelete !== undefined) && (
          <div className={styles.actions}>
            {onEdit && (
              <button
                ref={editButtonRef}
                type="button"
                className={styles.action}
                onClick={() => {
                  setEditing(true);
                }}
              >
                Edit<span className="visually-hidden"> your comment</span>
              </button>
            )}
            {onDelete && (
              <button type="button" className={styles.action} onClick={onDelete}>
                Delete<span className="visually-hidden"> comment by {comment.author.name}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </li>
  );
}
