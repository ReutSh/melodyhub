import { useEffect, useId, useState } from 'react';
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
  const [noteVisible, setNoteVisible] = useState(false);
  // Tooltip state for the disabled button (WCAG 1.4.13: hoverable, dismissible, persistent).
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [tapped, setTapped] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const tooltipActive = !canShare && (hovered || focused || tapped);

  // Escape dismisses the tooltip wherever keyboard focus is, while it can be showing.
  useEffect(() => {
    if (!tooltipActive) return;
    const dismissOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') setDismissed(true);
    };
    document.addEventListener('keydown', dismissOnEscape);
    return () => {
      document.removeEventListener('keydown', dismissOnEscape);
    };
  }, [tooltipActive]);

  const label = (
    <>
      <Icon name={canShare ? 'share' : 'lock'} />
      <span className="visually-hidden">Share, </span>
      <span aria-hidden="true">{count}</span>
      <span className="visually-hidden">{pluralize(count, 'share')}</span>
    </>
  );

  if (!canShare) {
    return (
      <span
        className={styles.wrapper}
        onMouseEnter={() => {
          setHovered(true);
          setDismissed(false);
        }}
        onMouseLeave={() => {
          setHovered(false);
          setTapped(false);
          setDismissed(false);
        }}
      >
        <button
          type="button"
          className={cx(styles.button, styles.disabled)}
          aria-disabled="true"
          aria-describedby={tooltipId}
          onClick={() => {
            // Touch screens have no hover: a tap shows the tooltip instead.
            setTapped(true);
            setDismissed(false);
          }}
          onFocus={() => {
            setFocused(true);
            setDismissed(false);
          }}
          onBlur={() => {
            setFocused(false);
            setTapped(false);
            setDismissed(false);
          }}
        >
          {label}
        </button>
        <span
          id={tooltipId}
          role="tooltip"
          className={cx(styles.tooltip, tapped && styles.shown, dismissed && styles.dismissed)}
        >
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
