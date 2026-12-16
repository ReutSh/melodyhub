import type { MouseEvent } from 'react';
import { Outlet, ScrollRestoration } from 'react-router';
import { NavBar } from '../../components/NavBar';
import { CURRENT_USER_ID } from '../../services';
import styles from './AppLayout.module.css';

/** Moves focus to <main> without adding a "#main" history entry. */
function skipToMain(event: MouseEvent<HTMLAnchorElement>): void {
  event.preventDefault();
  document.getElementById('main')?.focus();
}

/** The shell around every screen: skip link, NavBar and the routed content. */
export function AppLayout() {
  return (
    <>
      <a href="#main" className={styles.skipLink} onClick={skipToMain}>
        Skip to content
      </a>
      <NavBar currentUserId={CURRENT_USER_ID} />
      <main id="main" className={styles.main} tabIndex={-1}>
        <Outlet />
      </main>
      <ScrollRestoration />
    </>
  );
}
