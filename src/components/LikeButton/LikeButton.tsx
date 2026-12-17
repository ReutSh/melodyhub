import { useCallback, useState } from 'react';
import { useOptimisticToggle } from '../../hooks/useOptimisticToggle';
import { cx } from '../../utils/cx';
import { pluralize } from '../../utils/format';
import { Icon } from '../Icon';
import styles from './LikeButton.module.css';

export interface LikeButtonProps {
  liked: boolean;
  count: number;
  /** Saves the like. Resolves with the saved state and the new total; rejects on failure. */
  onChange: (liked: boolean) => Promise<{ liked: boolean; count: number }>;
}

export const LIKE_ERROR_MESSAGE = 'Couldn’t save your like. Try again.';

/** Optimistic like toggle (specs/stage-1-improvements.md §6, §7). */
export function LikeButton({ liked, count, onChange }: LikeButtonProps) {
  const commit = useCallback(
    async (active: boolean) => {
      const saved = await onChange(active);
      return { active: saved.liked, count: saved.count };
    },
    [onChange],
  );
  const like = useOptimisticToggle({ active: liked, count, commit, errorMessage: LIKE_ERROR_MESSAGE });
  // Animations play only after the user's own taps, never on page load.
  const [popKey, setPopKey] = useState(0);

  return (
    <span className={styles.wrapper}>
      <button
        type="button"
        className={cx(styles.button, like.active && styles.liked)}
        aria-pressed={like.active}
        onClick={() => {
          if (!like.active) setPopKey((key) => key + 1);
          like.toggle();
        }}
      >
        <span key={popKey} className={cx(styles.icon, popKey > 0 && like.active && styles.pop)}>
          <Icon name="heart" filled={like.active} />
        </span>
        <span className="visually-hidden">Like, </span>
        <span className={styles.countWindow} aria-hidden="true">
          <span key={like.count} className={cx(popKey > 0 && styles.countChange)}>
            {like.count}
          </span>
        </span>
        <span className="visually-hidden">{pluralize(like.count, 'like')}</span>
      </button>
      {/* Always rendered, so screen readers announce the message when it appears. */}
      <span className={styles.error} role="status">
        {like.error ?? ''}
      </span>
    </span>
  );
}
