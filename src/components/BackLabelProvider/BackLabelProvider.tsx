import type { ReactNode } from 'react';
import { BackLabelContext } from '../../hooks/backLabelContext';

export interface BackLabelProviderProps {
  /** Completes "Back to …" on pages opened from here, e.g. "the feed". */
  label: string;
  children: ReactNode;
}

/** Wraps a route screen, so links inside it tell the page they open where "Back" goes. */
export function BackLabelProvider({ label, children }: BackLabelProviderProps) {
  return <BackLabelContext value={label}>{children}</BackLabelContext>;
}
