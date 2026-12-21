import { useRef, useState } from 'react';
import type { CommentWithAuthor } from '../../types';
import { commentPermissions } from '../../utils/comments';
import buttons from '../Button/Button.module.css';
import { CommentComposer } from '../CommentComposer';
import { CommentList } from '../CommentList';
import { Dialog } from '../Dialog';
import styles from './PostComments.module.css';

/** The comment writes; the screen passes the service functions (components never import services). */
export interface CommentActions {
  add: (postId: string, text: string) => Promise<CommentWithAuthor>;
  edit: (commentId: string, text: string) => Promise<CommentWithAuthor>;
  remove: (commentId: string) => Promise<void>;
}

export interface PostCommentsProps {
  postId: string;
  postAuthorId: string;
  /** The comments to show: the first few in the feed, all on the post page. */
  comments: CommentWithAuthor[];
  totalCount: number;
  /** Compact (feed, profile): a "View all" link when some aren't shown. */
  compact: boolean;
  currentUserId: string;
  actions: CommentActions;
  /** Whose post: names the field ("Write a comment on Kofi Mensah’s post"), so feed cards' fields differ. */
  postAuthorName: string;
  /** +1 when a comment is posted, −1 when one is deleted, for the card's "N comments". */
  onCountChange?: (delta: number) => void;
}

/**
 * A post's comments with writing (added at the owner's request, 2026-12-18): a "Write a comment"
 * field under them; Edit on your own; Delete on your own and on any comment on your post, after a
 * confirmation. Each change shows once saved, and is announced.
 */
export function PostComments({ postId, postAuthorId, postAuthorName, comments, totalCount, compact, currentUserId, actions, onCountChange }: PostCommentsProps) {
  // The list follows new data from the screen, plus the changes made here.
  const [list, setList] = useState(comments);
  const [total, setTotal] = useState(totalCount);
  const [synced, setSynced] = useState(comments);
  if (synced !== comments) {
    setSynced(comments);
    setList(comments);
    setTotal(totalCount);
  }
  const [toDelete, setToDelete] = useState<CommentWithAuthor>();
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const composerRef = useRef<HTMLTextAreaElement>(null);
  // Cleared first, so the same message twice in a row is announced twice.
  const announce = (message: string) => {
    setAnnouncement('');
    requestAnimationFrame(() => {
      setAnnouncement(message);
    });
  };

  const confirmDelete = () => {
    if (!toDelete || deleting) return;
    setDeleting(true);
    setDeleteError('');
    actions.remove(toDelete.id).then(
      () => {
        // Changes, not totals: a post and a delete can be saving at the same time.
        setList((current) => current.filter((c) => c.id !== toDelete.id));
        setTotal((count) => count - 1);
        onCountChange?.(-1);
        setDeleting(false);
        setToDelete(undefined);
        announce('Comment deleted');
        // The comment and its buttons are gone: focus goes to the field below.
        requestAnimationFrame(() => composerRef.current?.focus());
      },
      (reason: unknown) => {
        setDeleting(false);
        setDeleteError(reason instanceof Error && reason.message ? reason.message : 'Couldn’t delete the comment. Try again.');
      },
    );
  };

  return (
    <div className={styles.comments}>
      {/* The feed leaves out "No comments yet": the field below says enough. */}
      {(!compact || total > 0) && (
        <CommentList
          comments={list}
          totalCount={total}
          {...(compact ? { postId } : {})}
          actionsFor={(comment) => {
            const { canEdit, canDelete } = commentPermissions(comment, postAuthorId, currentUserId);
            return {
              ...(canEdit
                ? {
                    onEdit: async (text: string) => {
                      const saved = await actions.edit(comment.id, text);
                      setList((current) => current.map((c) => (c.id === saved.id ? saved : c)));
                      announce('Comment saved');
                    },
                  }
                : {}),
              ...(canDelete
                ? {
                    onDelete: () => {
                      setDeleteError('');
                      setToDelete(comment);
                    },
                  }
                : {}),
            };
          }}
        />
      )}

      <CommentComposer
        label={`Write a comment on ${postAuthorName}’s post`}
        submitLabel="Post"
        submitHiddenSuffix={` a comment on ${postAuthorName}’s post`}
        busyLabel="Posting…"
        textareaRef={composerRef}
        onSubmit={async (text) => {
          const added = await actions.add(postId, text);
          setList((current) => [...current, added]);
          setTotal((count) => count + 1);
          onCountChange?.(1);
          announce('Comment posted');
        }}
      />

      <p className="visually-hidden" role="status">
        {announcement}
      </p>

      {toDelete && (
        <Dialog
          title="Delete this comment?"
          onClose={() => {
            if (!deleting) setToDelete(undefined);
          }}
        >
          <p className={styles.quote}>{toDelete.text}</p>
          <p>
            {toDelete.authorId === currentUserId
              ? 'It will be removed for everyone. This can’t be undone.'
              : `${toDelete.author.name}’s comment will be removed from your post. This can’t be undone.`}
          </p>
          <p className={styles.error} role="alert">
            {deleteError}
          </p>
          <div className={styles.dialogActions}>
            <button
              type="button"
              className={buttons.ghost}
              aria-disabled={deleting || undefined}
              onClick={() => {
                if (!deleting) setToDelete(undefined);
              }}
            >
              Cancel
            </button>
            <button type="button" className={buttons.danger} aria-disabled={deleting || undefined} onClick={confirmDelete}>
              {deleting ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
