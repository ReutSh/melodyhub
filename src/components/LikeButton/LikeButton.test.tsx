// Accessible names are matched with \s* after the comma: jsdom drops the space between the inline spans that Chrome keeps.
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { deferred } from '../../test/deferred';
import { LIKE_ERROR_MESSAGE, LikeButton } from './LikeButton';

describe('LikeButton', () => {
  it('shows the initial state and count', () => {
    render(<LikeButton liked count={1} onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: /^Like,\s*1 like$/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('updates immediately, saves, then shows the saved count', async () => {
    const user = userEvent.setup();
    const save = deferred<{ liked: boolean; count: number }>();
    const onChange = vi.fn(() => save.promise);
    render(<LikeButton liked={false} count={5} onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: /^Like,\s*5 likes$/ }));
    // Optimistic: already liked while the request is in flight.
    expect(screen.getByRole('button', { name: /^Like,\s*6 likes$/ })).toHaveAttribute('aria-pressed', 'true');
    expect(onChange).toHaveBeenCalledWith(true);
    await act(async () => {
      save.resolve({ liked: true, count: 7 });
      await save.promise;
    });
    expect(screen.getByRole('button', { name: /^Like,\s*7 likes$/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('rolls back and announces an error when saving fails', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn(() => Promise.reject(new Error('offline')));
    render(<LikeButton liked={false} count={5} onChange={onChange} />);
    await user.click(screen.getByRole('button'));
    expect(await screen.findByRole('status')).toHaveTextContent(LIKE_ERROR_MESSAGE);
    expect(screen.getByRole('button', { name: /^Like,\s*5 likes$/ })).toHaveAttribute('aria-pressed', 'false');
  });

  it('has an empty live region until something goes wrong', () => {
    render(<LikeButton liked={false} count={0} onChange={vi.fn()} />);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
});
