import { Link } from 'react-router';
import styles from './EmptyState.module.css';

export interface EmptyStateProps {
  title: string;
  message?: string;
  action?: { label: string; to: string };
  /** 'compact' for small spots such as an empty comment list. */
  size?: 'default' | 'compact';
}

export function EmptyState({ title, message, action, size = 'default' }: EmptyStateProps) {
  return (
    <div className={size === 'compact' ? styles.compact : styles.emptyState}>
      <span className={styles.ornament} aria-hidden="true" />
      <p className={styles.title}>{title}</p>
      {message && <p className={styles.message}>{message}</p>}
      {action && (
        <Link to={action.to} className={styles.action}>
          {action.label}
        </Link>
      )}
    </div>
  );
}
