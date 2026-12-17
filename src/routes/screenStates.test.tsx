import { render, screen } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as services from '../services';
import { FeedPage } from './FeedPage';
import { OpportunityPage } from './OpportunityPage';
import { PostPage } from './PostPage';
import { ProfilePage } from './ProfilePage';
import { RouteErrorPage } from './RouteErrorPage';

// Loading, empty and error states that the mock data never produces on its own
// (specs/stage-1.md §12.6–§12.8, specs/stage-1-improvements.md §8.2).

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      {
        errorElement: <RouteErrorPage />,
        children: [
          { path: '/feed', element: <FeedPage /> },
          { path: '/posts/:postId', element: <PostPage /> },
          { path: '/users/:userId', element: <ProfilePage /> },
          { path: '/opportunities/:opportunityId', element: <OpportunityPage /> },
        ],
      },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
}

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
  ] as const)('%s: a failed load shows the error screen, with a way back', async (path, loader) => {
    // React logs the error that the error boundary catches; that's expected here.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(services, loader).mockRejectedValue(new Error('offline'));
    renderAt(path);
    expect(await screen.findByRole('heading', { level: 1, name: 'Something went wrong' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('This screen couldn’t be loaded. Please try again.');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to the feed' })).toHaveAttribute('href', '/feed');
  });
});
