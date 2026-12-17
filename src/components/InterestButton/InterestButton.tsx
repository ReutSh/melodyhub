import { useCallback, useState } from 'react';
import { useOptimisticToggle } from '../../hooks/useOptimisticToggle';
import type { OpportunityType } from '../../types';
import { cx } from '../../utils/cx';
import { OPPORTUNITY_TYPE_CONFIG } from '../../utils/opportunity';
import { Icon } from '../Icon';
import styles from './InterestButton.module.css';

export interface InterestButtonProps {
  type: OpportunityType;
  interested: boolean;
  count: number;
  /** Saves the response. Resolves with the saved state and the new total; rejects on failure. */
  onChange: (interested: boolean) => Promise<{ interested: boolean; count: number }>;
}

export const INTEREST_ERROR_MESSAGE = 'Couldn’t save your response. Try again.';

/**
 * The opportunity's call to action, e.g. "I’m interested" → "Interested" (specs/stage-1-improvements.md
 * §6–§8.1). Optimistic, like the like button: it switches at once and rolls back if the save fails.
 */
export function InterestButton({ type, interested, count, onChange }: InterestButtonProps) {
  const config = OPPORTUNITY_TYPE_CONFIG[type];
  const commit = useCallback(
    async (active: boolean) => {
      const saved = await onChange(active);
      return { active: saved.interested, count: saved.count };
    },
    [onChange],
  );
  const response = useOptimisticToggle({ active: interested, count, commit, errorMessage: INTEREST_ERROR_MESSAGE });
  // The pop plays only for the user's own taps, when they respond (not when they take it back).
  const [taps, setTaps] = useState(0);
  const [popping, setPopping] = useState(false);

  return (
    <div className={styles.wrapper}>
      <button
        type="button"
        className={cx(styles.button, response.active && styles.active)}
        aria-pressed={response.active}
        onClick={() => {
          setTaps((value) => value + 1);
          setPopping(!response.active);
          response.toggle();
        }}
      >
        {response.active && (
          <span
            key={taps}
            className={cx(styles.icon, popping && styles.pop)}
            onAnimationEnd={() => {
              setPopping(false);
            }}
          >
            <Icon name="check" />
          </span>
        )}
        {response.active ? config.activeCta : config.cta}
      </button>
      <span className={styles.count}>{response.count} interested</span>
      {/* Always rendered, so screen readers announce the message when it appears. */}
      <span className={styles.message} role="status">
        {response.error ?? ''}
      </span>
    </div>
  );
}
