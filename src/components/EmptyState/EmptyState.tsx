import styles from './EmptyState.module.css';

export interface EmptyStateProps {
  title: string;
  message?: string;
  /** 'compact' for small spots such as an empty comment list. */
  size?: 'default' | 'compact';
}

export function EmptyState({ title, message, size = 'default' }: EmptyStateProps) {
  return (
    <div className={size === 'compact' ? styles.compact : styles.emptyState}>
      <span className={styles.ornament} aria-hidden="true" />
      <p className={styles.title}>{title}</p>
      {message && <p className={styles.message}>{message}</p>}
    </div>
  );
}
