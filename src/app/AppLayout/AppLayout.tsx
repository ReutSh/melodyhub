import { useMemo, useState } from 'react';
import type { MouseEvent } from 'react';
import { Outlet, ScrollRestoration, useLocation } from 'react-router';
import { CREATE_OPPORTUNITY_PATH, NavBar } from '../../components/NavBar';
import { CallProvider } from '../CallProvider';
import { ScreenLabelReporterContext } from '../../hooks/backLabelContext';
import { useCurrentUserId } from '../../hooks/useCurrentUserId';
import { useUnreadTotal } from '../../hooks/useUnreadTotal';
import type { FromState } from '../../types';
import { readFrom } from '../../utils/navigation';
import styles from './AppLayout.module.css';

/** Moves focus to <main> without adding a "#main" history entry. */
function skipToMain(event: MouseEvent<HTMLAnchorElement>): void {
  event.preventDefault();
  document.getElementById('main')?.focus();
}

/** The shell around every screen: skip link, NavBar and the routed content. */
export function AppLayout() {
  const location = useLocation();
  const currentUserId = useCurrentUserId();
  const unreadCount = useUnreadTotal();
  const { pathname, search } = location;
  const state: unknown = location.state;
  // The screen on show reports its Back label (BackLabelProvider), so the NavBar's Create link
  // can tell the form where "Back" goes, like links inside screens do.
  const [screenLabel, setScreenLabel] = useState<string>();
  const createState = useMemo((): FromState | undefined => {
    if (screenLabel) return { from: { pathname, search, label: screenLabel } };
    // Already on the form (it has no label of its own): keep the context it was opened with.
    if (pathname === CREATE_OPPORTUNITY_PATH) {
      const from = readFrom(state);
      return from ? { from } : undefined;
    }
    return undefined;
  }, [screenLabel, pathname, search, state]);

  return (
    <ScreenLabelReporterContext value={setScreenLabel}>
      <CallProvider>
        <a href="#main" className={styles.skipLink} onClick={skipToMain}>
          Skip to content
        </a>
        <NavBar currentUserId={currentUserId} createState={createState} unreadCount={unreadCount} />
        <main id="main" className={styles.main} tabIndex={-1}>
          <Outlet />
        </main>
        <ScrollRestoration />
      </CallProvider>
    </ScreenLabelReporterContext>
  );
}
