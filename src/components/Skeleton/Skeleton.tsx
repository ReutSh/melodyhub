import { cx } from '../../utils/cx';
import styles from './Skeleton.module.css';

export interface SkeletonProps {
  variant: 'post' | 'profile';
  /** How many placeholders (posts only). */
  count?: number;
  /** Announced to screen readers. */
  label?: string;
}

function PostSkeleton() {
  return (
    <div className={styles.card}>
      <div className={styles.row}>
        <span className={cx(styles.block, styles.circle)} />
        <div className={styles.lines}>
          <span className={styles.block} style={{ width: '40%' }} />
          <span className={styles.block} style={{ width: '25%' }} />
        </div>
      </div>
      <span className={styles.block} style={{ width: '90%' }} />
      <span className={styles.block} style={{ width: '70%' }} />
      <span className={cx(styles.block, styles.media)} />
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div className={styles.profile}>
      <span className={cx(styles.block, styles.cover)} />
      <span className={cx(styles.block, styles.bigCircle)} />
      <span className={styles.block} style={{ width: '45%' }} />
      <span className={styles.block} style={{ width: '30%' }} />
      <span className={styles.block} style={{ width: '80%' }} />
    </div>
  );
}

/** Placeholder shapes shown while a screen loads. */
export function Skeleton({ variant, count = 3, label = 'Loading…' }: SkeletonProps) {
  return (
    <div className={styles.skeleton} role="status" aria-live="polite">
      <span className="visually-hidden">{label}</span>
      <div aria-hidden="true" className={styles.stack}>
        {variant === 'profile' ? (
          <ProfileSkeleton />
        ) : (
          Array.from({ length: count }, (_, index) => <PostSkeleton key={index} />)
        )}
      </div>
    </div>
  );
}
