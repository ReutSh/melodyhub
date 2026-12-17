import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { deferred } from '../../test/deferred';
import { SHARE_ERROR_MESSAGE, ShareButton, SHARING_DISABLED_MESSAGE } from './ShareButton';

describe('ShareButton', () => {
  describe('when sharing is not allowed', () => {
    it('is aria-disabled, focusable, described by the tooltip, and never saves', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<ShareButton shared={false} count={3} canShare={false} onChange={onChange} />);
      const button = screen.getByRole('button', { name: /^Share,\s*3 shares$/ });
      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(button).not.toBeDisabled();
      expect(button).not.toHaveAttribute('aria-pressed');
      expect(button).toHaveAccessibleDescription(SHARING_DISABLED_MESSAGE);
      await user.tab();
      expect(button).toHaveFocus();
      await user.click(button);
      expect(onChange).not.toHaveBeenCalled();
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    it('Escape dismisses the tooltip, and focus shows it again', async () => {
      const user = userEvent.setup();
      render(<ShareButton shared={false} count={0} canShare={false} onChange={vi.fn()} />);
      const tooltip = screen.getByRole('tooltip', { hidden: true });
      await user.tab();
      await user.keyboard('{Escape}');
      expect(tooltip.className).toMatch(/dismissed/);
      fireEvent.blur(screen.getByRole('button'));
      fireEvent.focus(screen.getByRole('button'));
      expect(tooltip.className).not.toMatch(/dismissed/);
    });
  });

  describe('when sharing is allowed', () => {
    it('is a toggle that shares immediately, announces it, and adopts the saved count', async () => {
      const user = userEvent.setup();
      const save = deferred<{ shared: boolean; count: number }>();
      const onChange = vi.fn(() => save.promise);
      render(<ShareButton shared={false} count={1} canShare onChange={onChange} />);
      const button = screen.getByRole('button', { name: /^Share,\s*1 share$/ });
      expect(button).toHaveAttribute('aria-pressed', 'false');
      expect(screen.queryByRole('tooltip', { hidden: true })).not.toBeInTheDocument();
      await user.click(button);
      expect(screen.getByRole('button', { name: /^Share,\s*2 shares$/ })).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByRole('status')).toHaveTextContent('Shared');
      expect(onChange).toHaveBeenCalledWith(true);
      await act(async () => {
        save.resolve({ shared: true, count: 2 });
        await save.promise;
      });
      expect(screen.getByRole('button', { name: /^Share,\s*2 shares$/ })).toHaveAttribute('aria-pressed', 'true');
    });

    it('unsharing announces "Share removed"', async () => {
      const user = userEvent.setup();
      render(<ShareButton shared count={2} canShare onChange={() => Promise.resolve({ shared: false, count: 1 })} />);
      await user.click(screen.getByRole('button'));
      expect(screen.getByRole('status')).toHaveTextContent('Share removed');
      expect(await screen.findByRole('button', { name: /^Share,\s*1 share$/ })).toHaveAttribute('aria-pressed', 'false');
    });

    it('rolls back on failure, replacing "Shared" with the error', async () => {
      const user = userEvent.setup();
      render(<ShareButton shared={false} count={0} canShare onChange={() => Promise.reject(new Error('offline'))} />);
      await user.click(screen.getByRole('button'));
      expect(await screen.findByText(SHARE_ERROR_MESSAGE)).toBeInTheDocument();
      expect(screen.getByRole('status')).not.toHaveTextContent('Shared');
      expect(screen.getByRole('button', { name: /^Share,\s*0 shares$/ })).toHaveAttribute('aria-pressed', 'false');
    });
  });
});
