import { lazy, Suspense, useSyncExternalStore } from 'react';
import { RouterProvider } from 'react-router/dom';
import { getSessionVersion, subscribeToSession } from '../services';
import { router } from './router';

/**
 * Demo tools: in development, or in a build made with VITE_DEMO_TOOLS=true (specs/stage-1.md §14.2).
 * Vite replaces both values at build time, so in a normal production build this is `false`, and the
 * dynamic import, with everything it loads, is left out of the bundle.
 */
const DEMO_TOOLS_ENABLED = import.meta.env.DEV || import.meta.env.VITE_DEMO_TOOLS === 'true';
const DemoTools = DEMO_TOOLS_ENABLED ? lazy(() => import('./DemoTools/DemoTools').then((module) => ({ default: module.DemoTools }))) : null;

export function App() {
  // Switching user or resetting the demo re-mounts every screen (without a page reload),
  // so each one loads its data again as the new user. The URL stays.
  const sessionVersion = useSyncExternalStore(subscribeToSession, getSessionVersion);
  return (
    <>
      <RouterProvider key={sessionVersion} router={router} />
      {DemoTools && (
        <Suspense fallback={null}>
          <DemoTools />
        </Suspense>
      )}
    </>
  );
}
