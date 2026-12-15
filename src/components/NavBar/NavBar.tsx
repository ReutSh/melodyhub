import { Link, NavLink } from 'react-router';
import { HomeIcon, LogoMark, ProfileIcon } from './icons';
import styles from './NavBar.module.css';

export interface NavBarProps {
  /** The signed-in user; the Profile tab links to their profile. */
  currentUserId: string;
}

/**
 * Site header with the logo and main navigation.
 * Below 768px the links become a fixed bottom tab bar; from 768px they sit in the top bar.
 * The layout switch is CSS-only.
 */
export function NavBar({ currentUserId }: NavBarProps) {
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
              <NavLink to={`/users/${currentUserId}`} className={styles.link}>
                <ProfileIcon className={styles.icon} />
                <span>Profile</span>
              </NavLink>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
