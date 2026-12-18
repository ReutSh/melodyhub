import type { Message } from '../../types';
import { formatDuration } from '../../utils/format';
import { cx } from '../../utils/cx';
import styles from './MessageBubble.module.css';

/** Client-side states: "Sending…" and "Not sent" exist only here (specs/product.md §7). */
export type MessageStatus = 'sending' | 'sent' | 'read' | 'failed';

export interface MessageBubbleProps {
  message: Exclude<Message, { kind: 'call' }>;
  /** Mine sit on the right, theirs on the left. */
  mine: boolean;
  /** Shown under my latest message, and under any that failed. */
  status?: MessageStatus;
  onRetry?: () => void;
  /** The sender's name, for screen readers ("Kofi Mensah: …"). */
  senderName: string;
}

const STATUS_TEXT: Record<Exclude<MessageStatus, 'failed'>, string> = { sending: 'Sending…', sent: 'Sent', read: 'Read' };

function formatClock(iso: string): string {
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
}

/** One text, photo or voice message (specs/product.md §12.1). */
export function MessageBubble({ message, mine, status, onRetry, senderName }: MessageBubbleProps) {
  return (
    <li className={cx(styles.row, mine ? styles.mine : styles.theirs)}>
      <div className={cx(styles.bubble, message.kind !== 'text' && styles.media, status === 'failed' && styles.failed)}>
        <span className="visually-hidden">{mine ? 'You' : senderName}: </span>
        {message.kind === 'text' && <p className={styles.text}>{message.text}</p>}
        {message.kind === 'image' && (
          <figure className={styles.figure}>
            <img
              className={styles.image}
              src={message.image.url}
              alt={message.image.alt}
              width={message.image.width}
              height={message.image.height}
              loading="lazy"
            />
            {message.text && <figcaption className={styles.text}>{message.text}</figcaption>}
          </figure>
        )}
        {message.kind === 'audio' && (
          <div className={styles.voice}>
            <span className={styles.voiceLabel}>Voice message · {formatDuration(message.audio.durationSeconds)}</span>
            <audio className={styles.audio} controls preload="none" src={message.audio.url}>
              <a href={message.audio.url}>Download the voice message</a>
            </audio>
          </div>
        )}
        <time className={styles.time} dateTime={message.createdAt}>
          {formatClock(message.createdAt)}
        </time>
      </div>
      {status === 'failed' ? (
        <p className={styles.error}>
          Not sent ·{' '}
          <button type="button" className={styles.retry} onClick={onRetry}>
            Retry
          </button>
        </p>
      ) : (
        status && (
          <p className={styles.status} data-status={status}>
            {STATUS_TEXT[status]}
          </p>
        )
      )}
    </li>
  );
}
