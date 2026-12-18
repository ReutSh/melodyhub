import type { MouseEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { isPlainLeftClick, readFrom } from '../../utils/navigation';
import { Icon } from '../Icon';
import styles from './BackLink.module.css';

/**
 * "Back to {label}" when the page was opened from inside the app, otherwise "Back to the feed"
 * (specs/stage-1-improvements.md §5). A plain click goes back in history, so the previous page keeps
 * its scroll position; modified clicks keep the real href, e.g. to open it in a new tab.
 */
export interface BackLinkProps {
  /** Where Back goes when the page wasn't opened from inside the app. Default: the feed. */
  fallback?: { to: string; label: string };
}

export function BackLink({ fallback = { to: '/feed', label: 'the feed' } }: BackLinkProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const from = readFrom(location.state);
  const href = from ? `${from.pathname}${from.search}` : fallback.to;
  const label = from ? from.label : fallback.label;

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    // The very first entry of a session has the key 'default': there's nothing in the app to go back to.
    if (!from || location.key === 'default' || !isPlainLeftClick(event)) return;
    event.preventDefault();
    void navigate(-1);
  };

  return (
    <Link to={href} className={styles.back} onClick={handleClick}>
      <Icon name="back" />
      Back to {label}
    </Link>
  );
}
