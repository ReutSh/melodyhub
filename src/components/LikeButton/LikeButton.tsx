import { useState } from 'react';
import { cx } from '../../utils/cx';
import { pluralize } from '../../utils/format';
import { Icon } from '../Icon';
import styles from './LikeButton.module.css';

export interface LikeButtonProps {
  count: number;
  initiallyLiked?: boolean;
}

/** Toggles a like locally (nothing is saved until Stage 2). */
export function LikeButton({ count, initiallyLiked = false }: LikeButtonProps) {
  const [liked, setLiked] = useState(initiallyLiked);
  const shownCount = count + (liked === initiallyLiked ? 0 : liked ? 1 : -1);

  return (
    <button
      type="button"
      className={cx(styles.button, liked && styles.liked)}
      aria-pressed={liked}
      onClick={() => {
        setLiked((value) => !value);
      }}
    >
      <Icon name="heart" filled={liked} />
      <span className="visually-hidden">Like, </span>
      <span aria-hidden="true">{shownCount}</span>
      <span className="visually-hidden">{pluralize(shownCount, 'like')}</span>
    </button>
  );
}
