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
  // Animations play only for the user's own taps: never on page load or when data refreshes.
  const [taps, setTaps] = useState(0);
  const [popping, setPopping] = useState(false);

  return (
    <span className={styles.wrapper}>
      <button
        type="button"
        className={cx(styles.button, like.active && styles.liked)}
        aria-pressed={like.active}
        onClick={() => {
          setTaps((count) => count + 1);
          setPopping(!like.active); // pop when liking, not when unliking
          like.toggle();
        }}
      >
        <span
          key={taps}
          className={cx(styles.icon, popping && styles.pop)}
          onAnimationEnd={() => {
            setPopping(false);
          }}
        >
          <Icon name="heart" filled={like.active} />
        </span>
        <span className="visually-hidden">Like, </span>
        <span className={styles.countWindow} aria-hidden="true">
          <span key={like.count} className={cx(taps > 0 && styles.countChange)}>
            {like.count}
          </span>
        </span>
        <span className="visually-hidden">{pluralize(like.count, 'like')}</span>
      </button>
      {/* Always rendered, so screen readers announce the message when it appears.
          Positioned over the row below the actions, so it never moves the buttons. */}
      <span className={styles.message} role="status">
        {like.error ?? ''}
      </span>
    </span>
  );
}
