import { useCallback, useEffect, useId, useState } from 'react';
import { useOptimisticToggle } from '../../hooks/useOptimisticToggle';
import { cx } from '../../utils/cx';
import { pluralize } from '../../utils/format';
import { Icon } from '../Icon';
import styles from './ShareButton.module.css';

export interface ShareButtonProps {
  /** Whether the current user has shared the post. */
  shared: boolean;
  count: number;
  /** From the service layer (`post.canShare`); never computed here. */
  canShare: boolean;
  /** Saves the share. Resolves with the saved state and the new total; rejects on failure. */
  onChange: (shared: boolean) => Promise<{ shared: boolean; count: number }>;
}

export const SHARING_DISABLED_MESSAGE = 'The author has disabled sharing';
export const SHARE_ERROR_MESSAGE = 'Couldn’t share this post. Try again.';

/**
 * Share button that follows the opt-in sharing rule (specs/product.md §8).
 * Not allowed: stays visible and focusable, aria-disabled, with a tooltip on hover and focus.
 * Allowed: an optimistic toggle (specs/stage-1-improvements.md §7).
 */
export function ShareButton({ shared, count, canShare, onChange }: ShareButtonProps) {
  const tooltipId = useId();
  const commit = useCallback(
    async (active: boolean) => {
      const saved = await onChange(active);
      return { active: saved.shared, count: saved.count };
    },
    [onChange],
  );
  const share = useOptimisticToggle({ active: shared, count, commit, errorMessage: SHARE_ERROR_MESSAGE });
  // What to announce after the user's tap; hidden again if the share is rolled back.
  const [announcement, setAnnouncement] = useState<{ text: string; forActive: boolean }>();
  const [taps, setTaps] = useState(0);
  const [popping, setPopping] = useState(false);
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

  const label = (shownCount: number) => (
    <>
      <span className="visually-hidden">Share, </span>
      <span aria-hidden="true">{shownCount}</span>
      <span className="visually-hidden">{pluralize(shownCount, 'share')}</span>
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
          <Icon name="lock" />
          {label(count)}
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

  const confirmation = announcement?.forActive === share.active ? announcement.text : '';
  return (
    <span className={styles.toggleWrapper}>
      <button
        type="button"
        className={cx(styles.button, share.active && styles.shared)}
        aria-pressed={share.active}
        onClick={() => {
          const next = !share.active;
          setAnnouncement({ text: next ? 'Shared' : 'Share removed', forActive: next });
          setTaps((count) => count + 1);
          setPopping(next);
          share.toggle();
        }}
      >
        <span
          key={taps}
          className={cx(styles.icon, popping && styles.pop)}
          onAnimationEnd={() => {
            setPopping(false);
          }}
        >
          <Icon name={share.active ? 'check' : 'share'} />
        </span>
        {label(share.count)}
      </button>
      {/* Always rendered, so screen readers announce changes. "Shared" is for screen readers only
          (the check icon shows it); an error is shown too, over the row below, so buttons never move. */}
      <span className={share.error ? styles.message : 'visually-hidden'} role="status">
        {share.error ?? confirmation}
      </span>
    </span>
  );
}
