import { createContext } from 'react';

/** The current screen's "Back to …" label, provided by each route screen (see BackLabelProvider). */
export const BackLabelContext = createContext<string | undefined>(undefined);
