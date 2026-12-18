import styles from './UnreadBadge.module.css';

export interface UnreadBadgeProps {
  count: number;
  /** 'dot' sits on a tab icon; 'pill' sits at the end of an inbox row. */
  variant?: 'dot' | 'pill';
}

/**
 * A count of unread items. Visual only (aria-hidden): the control it belongs to carries the count in
 * its accessible name ("Messages, 3 unread"). Nothing renders at zero; 100 or more shows "99+".
 */
export function UnreadBadge({ count, variant = 'pill' }: UnreadBadgeProps) {
  if (count <= 0) return null;
  return (
    <span className={variant === 'dot' ? styles.dot : styles.pill} aria-hidden="true">
      {count > 99 ? '99+' : count}
    </span>
  );
}
