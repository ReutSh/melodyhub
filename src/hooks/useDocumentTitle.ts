import { useEffect } from 'react';

const APP_NAME = 'MelodyHub';

/** Sets the tab title to "<title> · MelodyHub", or just "MelodyHub" when no title is given. */
export function useDocumentTitle(title?: string): void {
  useEffect(() => {
    document.title = title ? `${title} · ${APP_NAME}` : APP_NAME;
  }, [title]);
}
