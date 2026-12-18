import { Link } from 'react-router';
import { useFromState } from '../../hooks/useFromState';
import type { ConversationSummary } from '../../types';
import { cx } from '../../utils/cx';
import { Avatar } from '../Avatar';
import { Timestamp } from '../Timestamp';
import { UnreadBadge } from '../UnreadBadge';
import styles from './ConversationListItem.module.css';

export interface ConversationListItemProps {
  conversation: ConversationSummary;
}

/**
 * An inbox row (specs/product.md §12.1): avatar, name, last message, time and unread count.
 * Unread rows are bold. The whole row is one link, named with the person and the row's state
 * ("Sofia Reyes, 2 unread"); the preview and time follow it in reading order.
 */
export function ConversationListItem({ conversation }: ConversationListItemProps) {
  const fromState = useFromState();
  const { peer, preview, previewIsMine, unreadCount, incomingRequest, requestState, lastActivityAt } = conversation;
  const unread = unreadCount > 0;
  const status = incomingRequest
    ? 'Message request'
    : requestState === 'pending'
      ? 'Request sent'
      : unread
        ? `${String(unreadCount)} unread`
        : undefined;
  const text = `${previewIsMine ? 'You: ' : ''}${preview}`;

  return (
    <li className={cx(styles.item, unread && styles.unread)}>
      <Avatar name={peer.name} src={peer.avatarUrl} size="md" decorative />
      <div className={styles.body}>
        <div className={styles.top}>
          <Link
            to={`/messages/${conversation.id}`}
            state={fromState}
            className={styles.link}
            aria-label={status ? `${peer.name}, ${status}` : undefined}
          >
            <span className={styles.name}>{peer.name}</span>
          </Link>
          <Timestamp iso={lastActivityAt} />
        </div>
        <div className={styles.bottom}>
          <p className={styles.preview}>{text}</p>
          {incomingRequest ? (
            <span className={styles.request} aria-hidden="true">
              Request
            </span>
          ) : (
            <UnreadBadge count={unreadCount} />
          )}
          {requestState === 'pending' && !incomingRequest && (
            <span className={styles.sent} aria-hidden="true">
              Request sent
            </span>
          )}
        </div>
      </div>
    </li>
  );
}

