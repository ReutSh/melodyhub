import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ShareButton, SHARING_DISABLED_MESSAGE } from './ShareButton';

describe('ShareButton', () => {
  it('when sharing is not allowed: aria-disabled, focusable, described by the tooltip', async () => {
    const user = userEvent.setup();
    render(<ShareButton count={3} canShare={false} />);
    const button = screen.getByRole('button', { name: /^Share,\s*3 shares$/ });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).not.toBeDisabled();
    expect(button).toHaveAccessibleDescription(SHARING_DISABLED_MESSAGE);
    await user.tab();
    expect(button).toHaveFocus();
    await user.click(button);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('Escape dismisses the tooltip, and focus shows it again', async () => {
    const user = userEvent.setup();
    render(<ShareButton count={0} canShare={false} />);
    const tooltip = screen.getByRole('tooltip', { hidden: true });
    await user.tab();
    await user.keyboard('{Escape}');
    expect(tooltip.className).toMatch(/dismissed/);
    fireEvent.blur(screen.getByRole('button'));
    fireEvent.focus(screen.getByRole('button'));
    expect(tooltip.className).not.toMatch(/dismissed/);
  });

  it('when sharing is allowed: no tooltip, and a click shows the Stage 2 note', async () => {
    const user = userEvent.setup();
    render(<ShareButton count={1} canShare />);
    const button = screen.getByRole('button', { name: /^Share,\s*1 share$/ });
    expect(button).not.toHaveAttribute('aria-disabled');
    expect(screen.queryByRole('tooltip', { hidden: true })).not.toBeInTheDocument();
    await user.click(button);
    expect(screen.getByRole('status')).toHaveTextContent('Sharing comes in Stage 2');
  });
});
