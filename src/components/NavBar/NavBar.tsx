import { Link, NavLink, useLocation } from 'react-router';
import type { FromState } from '../../types';
import { UnreadBadge } from '../UnreadBadge';
import { HomeIcon, LogoMark, MessagesIcon, OpportunitiesIcon, PlusIcon, ProfileIcon } from './icons';
import styles from './NavBar.module.css';

export interface NavBarProps {
  /** The signed-in user; the Profile tab links to their profile. */
  currentUserId: string;
  /** Router state for the Create link, so the form's Back link returns to the current screen. */
  createState?: FromState;
  /** Unread messages plus pending requests, shown on the Messages tab. */
  unreadCount?: number;
}

export const CREATE_OPPORTUNITY_PATH = '/opportunities/new';

/**
 * Site header with the logo and main navigation (specs/stage-1.md §14.3).
 * Below 768px the links become a fixed bottom tab bar (Feed · Opportunities · Create · Messages ·
 * Profile); from 768px
 * they sit in the top bar, and Create becomes a highlighted button at the end.
 * The two Create links are shown one at a time with CSS (display: none hides the other from
 * assistive tech too), so the order is right in each layout.
 */
export function NavBar({ currentUserId, createState, unreadCount = 0 }: NavBarProps) {
  const { pathname } = useLocation();
  // The hub, the calendar and every opportunity are in the Opportunities section; Create has its own tab.
  const inOpportunities = pathname === '/opportunities' || (pathname.startsWith('/opportunities/') && pathname !== CREATE_OPPORTUNITY_PATH);
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link to="/feed" className={styles.logo}>
          <LogoMark className={styles.logoMark} />
          <span>MelodyHub</span>
        </Link>

        <nav className={styles.nav} aria-label="Main">
          <ul className={styles.list}>
            <li>
              <NavLink to="/feed" className={styles.link}>
                <HomeIcon className={styles.icon} />
                <span>Feed</span>
              </NavLink>
            </li>
            <li>
              <Link to="/opportunities" className={styles.link} aria-current={inOpportunities ? 'page' : undefined}>
                <OpportunitiesIcon className={styles.icon} />
                <span>Opportunities</span>
              </Link>
            </li>
            <li className={styles.createTab}>
              <NavLink to={CREATE_OPPORTUNITY_PATH} state={createState} className={styles.link}>
                <span className={styles.createIcon}>
                  <PlusIcon className={styles.icon} />
                </span>
                <span>
                  Create<span className="visually-hidden"> an Opportunity</span>
                </span>
              </NavLink>
            </li>
            <li>
              <NavLink
                to="/messages"
                className={styles.link}
                aria-label={unreadCount > 0 ? `Messages, ${String(unreadCount)} unread` : undefined}
              >
                <span className={styles.iconWrap}>
                  <MessagesIcon className={styles.icon} />
                  <UnreadBadge count={unreadCount} variant="dot" />
                </span>
                <span>Messages</span>
              </NavLink>
            </li>
            <li>
              <NavLink to={`/users/${currentUserId}`} className={styles.link}>
                <ProfileIcon className={styles.icon} />
                <span>Profile</span>
              </NavLink>
            </li>
            <li className={styles.createButtonItem}>
              <NavLink to={CREATE_OPPORTUNITY_PATH} state={createState} className={styles.createButton}>
                <PlusIcon className={styles.icon} />
                <span>
                  Create<span className={styles.long}> an Opportunity</span>
                </span>
              </NavLink>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
