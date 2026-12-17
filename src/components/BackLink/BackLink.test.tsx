import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { describe, expect, it } from 'vitest';
import { CurrentPath } from '../../test/CurrentPath';
import { BackLink } from './BackLink';

const FROM_PROFILE = { from: { pathname: '/users/u5', search: '', label: 'Aiko Tanaka’s profile' } };

/** A history of entries, the last one showing the BackLink. */
function renderAt(entries: { pathname: string; state?: unknown }[]) {
  const router = createMemoryRouter(
    [
      { path: '/posts/:postId', element: <BackLink /> },
      { path: '*', element: <CurrentPath /> },
    ],
    { initialEntries: entries, initialIndex: entries.length - 1 },
  );
  render(<RouterProvider router={router} />);
  return { router, user: userEvent.setup() };
}

describe('BackLink', () => {
  it('without context (a direct link), goes to the feed', async () => {
    const { router, user } = renderAt([{ pathname: '/posts/p1' }]);
    const link = screen.getByRole('link', { name: 'Back to the feed' });
    expect(link).toHaveAttribute('href', '/feed');
    await user.click(link);
    expect(router.state.location.pathname).toBe('/feed');
  });

  it('with context, names the previous page and links to it', () => {
    renderAt([{ pathname: '/users/u5' }, { pathname: '/posts/p8', state: FROM_PROFILE }]);
    expect(screen.getByRole('link', { name: 'Back to Aiko Tanaka’s profile' })).toHaveAttribute('href', '/users/u5');
  });

  it('keeps the search part of the previous URL', () => {
    renderAt([{ pathname: '/posts/p8', state: { from: { pathname: '/feed', search: '?page=2', label: 'the feed' } } }]);
    expect(screen.getByRole('link', { name: 'Back to the feed' })).toHaveAttribute('href', '/feed?page=2');
  });

  it('a plain click goes back in history instead of adding an entry', async () => {
    const { router, user } = renderAt([
      { pathname: '/feed' },
      { pathname: '/users/u5' },
      { pathname: '/posts/p8', state: FROM_PROFILE },
    ]);
    await user.click(screen.getByRole('link', { name: 'Back to Aiko Tanaka’s profile' }));
    expect(router.state.location.pathname).toBe('/users/u5');
    expect(router.state.historyAction).toBe('POP');
  });

  it('a modified click is left to the browser (e.g. open in a new tab)', () => {
    const { router } = renderAt([{ pathname: '/users/u5' }, { pathname: '/posts/p8', state: FROM_PROFILE }]);
    const link = screen.getByRole('link', { name: 'Back to Aiko Tanaka’s profile' });
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, metaKey: true });
    fireEvent(link, event);
    // React Router also ignores modified clicks, so nothing navigates in the app.
    expect(router.state.location.pathname).toBe('/posts/p8');
    expect(event.defaultPrevented).toBe(false);
  });

  it('ignores malformed state and falls back to the feed', () => {
    renderAt([{ pathname: '/posts/p8', state: { from: { pathname: 'https://evil.example', label: 'x' } } }]);
    expect(screen.getByRole('link', { name: 'Back to the feed' })).toHaveAttribute('href', '/feed');
  });
});
