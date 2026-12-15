import { useId, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { cx } from '../../utils/cx';
import { pluralize } from '../../utils/format';
import { Icon } from '../Icon';
import styles from './ShareButton.module.css';

export interface ShareButtonProps {
  count: number;
  /** From the service layer (`post.canShare`); never computed here. */
  canShare: boolean;
}

export const SHARING_DISABLED_MESSAGE = 'The author has disabled sharing';

/**
 * Share button that follows the opt-in sharing rule (specs/product.md §8).
 * Not allowed: stays visible and focusable, aria-disabled, with a tooltip on hover and focus.
 * Allowed: Stage 1 shows a short note instead of sharing.
 */
export function ShareButton({ count, canShare }: ShareButtonProps) {
  const tooltipId = useId();
  const [tooltipDismissed, setTooltipDismissed] = useState(false);
  const [noteVisible, setNoteVisible] = useState(false);

  const label = (
    <>
      <Icon name={canShare ? 'share' : 'lock'} />
      <span className="visually-hidden">Share, </span>
      <span aria-hidden="true">{count}</span>
      <span className="visually-hidden">{pluralize(count, 'share')}</span>
    </>
  );

  if (!canShare) {
    const dismissOnEscape = (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.key === 'Escape') setTooltipDismissed(true);
    };
    const resetTooltip = () => {
      setTooltipDismissed(false);
    };
    return (
      <span className={styles.wrapper} onMouseEnter={resetTooltip} onMouseLeave={resetTooltip}>
        <button
          type="button"
          className={cx(styles.button, styles.disabled)}
          aria-disabled="true"
          aria-describedby={tooltipId}
          onKeyDown={dismissOnEscape}
          onFocus={resetTooltip}
          onBlur={resetTooltip}
        >
          {label}
        </button>
        <span id={tooltipId} role="tooltip" className={cx(styles.tooltip, tooltipDismissed && styles.dismissed)}>
          {SHARING_DISABLED_MESSAGE}
        </span>
      </span>
    );
  }

  return (
    <span className={styles.wrapper}>
      <button
        type="button"
        className={styles.button}
        onClick={() => {
          setNoteVisible(true);
        }}
      >
        {label}
      </button>
      <span className={styles.note} role="status">
        {noteVisible ? 'Sharing comes in Stage 2' : ''}
      </span>
    </span>
  );
}
