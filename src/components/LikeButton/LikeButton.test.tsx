// Accessible names are matched with \s* after the comma: jsdom drops the space between the inline spans that Chrome keeps.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { LikeButton } from './LikeButton';

describe('LikeButton', () => {
  it('toggles the like and the count', async () => {
    const user = userEvent.setup();
    render(<LikeButton count={5} />);
    const button = screen.getByRole('button', { name: /^Like,\s*5 likes$/ });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    await user.click(button);
    expect(screen.getByRole('button', { name: /^Like,\s*6 likes$/ })).toHaveAttribute('aria-pressed', 'true');
    await user.click(button);
    expect(screen.getByRole('button', { name: /^Like,\s*5 likes$/ })).toHaveAttribute('aria-pressed', 'false');
  });

  it('uses the singular for one like', () => {
    render(<LikeButton count={1} />);
    expect(screen.getByRole('button', { name: /^Like,\s*1 like$/ })).toBeInTheDocument();
  });
});
