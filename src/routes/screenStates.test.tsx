import { render, screen, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as services from '../services';
import { routes } from '../app/routes';

// Loading, empty and error states that the mock data never produces on its own
// (specs/stage-1.md §12.6–§12.8, specs/stage-1-improvements.md §8.2).
// Renders the app's real route tree (layout included) in a memory router.

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
}

beforeEach(() => {
  // The layout's ScrollRestoration scrolls the window, which jsdom doesn't implement.
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('screen states', () => {
  it('the feed shows "Nothing here yet" when there are no posts or opportunities', async () => {
    vi.spyOn(services, 'getFeed').mockResolvedValue([]);
    renderAt('/feed');
    expect(await screen.findByText('Nothing here yet')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Posts and opportunities, newest first' })).not.toBeInTheDocument();
  });

  it.each([
    ['/feed', 'getFeed'],
    ['/posts/p1', 'getPostById'],
    ['/users/u1', 'getUserById'],
    ['/opportunities/o1', 'getOpportunityById'],
  ] as const)('%s: a failed load shows the error screen inside the layout, with a way back', async (path, loader) => {
    // React logs the error that the error boundary catches; that's expected here.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(services, loader).mockRejectedValue(new Error('offline'));
    renderAt(path);
    expect(await screen.findByRole('heading', { level: 1, name: 'Something went wrong' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('This screen couldn’t be loaded. Please try again.');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to the feed' })).toHaveAttribute('href', '/feed');
    // Inside the layout: the error is in <main>, and the navigation is still there and works.
    expect(screen.getByRole('main')).toContainElement(screen.getByRole('heading', { level: 1, name: 'Something went wrong' }));
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'Feed' })).toHaveAttribute('href', '/feed');
    expect(within(nav).getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/users/u1');
  });
});
