import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { CurrentPath } from './CurrentPath';

/**
 * Renders a component inside a memory router at `path`. Any other URL renders
 * just the pathname, so tests can check where a link went.
 */
export function renderWithRouter(ui: ReactElement, { path = '/' }: { path?: string } = {}) {
  const router = createMemoryRouter(
    [
      { path, element: ui },
      { path: '*', element: <CurrentPath /> },
    ],
    { initialEntries: [path] },
  );
  const user = userEvent.setup();
  return { user, router, ...render(<RouterProvider router={router} />) };
}
