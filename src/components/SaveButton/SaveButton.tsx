import { useCallback } from 'react';
import { useOptimisticToggle } from '../../hooks/useOptimisticToggle';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon';
import styles from './SaveButton.module.css';

export interface SaveButtonProps {
  saved: boolean;
  /** Saves the bookmark; resolves with the saved state, rejects on failure. */
  onChange: (saved: boolean) => Promise<{ saved: boolean }>;
  /** What is saved, for screen readers: "Save Late-night jazz showcase". */
  label: string;
}

export const SAVE_ERROR_MESSAGE = 'Couldn’t save. Try again.';

/** Save, a bookmark toggle (product §13.2): optimistic like Like, rolled back if the save fails. */
export function SaveButton({ saved, onChange, label }: SaveButtonProps) {
  const commit = useCallback(async (active: boolean) => ({ active: (await onChange(active)).saved, count: 0 }), [onChange]);
  const toggle = useOptimisticToggle({ active: saved, count: 0, commit, errorMessage: SAVE_ERROR_MESSAGE });
  return (
    <span className={styles.wrapper}>
      <button
        type="button"
        className={cx(styles.button, toggle.active && styles.active)}
        aria-pressed={toggle.active}
        onClick={toggle.toggle}
      >
        <Icon name="bookmark" filled={toggle.active} />
        {toggle.active ? 'Saved' : 'Save'}
        {/* Names which one, among many on the hub; the visible word stays first in the name. */}
        <span className="visually-hidden"> {label}</span>
      </button>
      <span className={styles.message} role="status">
        {toggle.error ?? ''}
      </span>
    </span>
  );
}
