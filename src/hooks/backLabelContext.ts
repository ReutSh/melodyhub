import { createContext } from 'react';

/** The current screen's "Back to …" label, provided by each route screen (see BackLabelProvider). */
export const BackLabelContext = createContext<string | undefined>(undefined);

/**
 * Lets the screen tell the layout its label, for links outside the screen such as the NavBar's
 * Create link (specs/stage-1-improvements.md §5). Undefined outside AppLayout, e.g. in unit tests.
 */
export const ScreenLabelReporterContext = createContext<((label: string | undefined) => void) | undefined>(undefined);
