import { useContext, useEffect } from 'react';
import type { ReactNode } from 'react';
import { BackLabelContext, ScreenLabelReporterContext } from '../../hooks/backLabelContext';

export interface BackLabelProviderProps {
  /** Completes "Back to …" on pages opened from here, e.g. "the feed". */
  label: string;
  children: ReactNode;
}

/**
 * Wraps a route screen, so links inside it tell the page they open where "Back" goes.
 * Also reports the label to the layout, for the NavBar's links.
 */
export function BackLabelProvider({ label, children }: BackLabelProviderProps) {
  const report = useContext(ScreenLabelReporterContext);
  useEffect(() => {
    report?.(label);
    return () => {
      report?.(undefined);
    };
  }, [report, label]);
  return <BackLabelContext value={label}>{children}</BackLabelContext>;
}
