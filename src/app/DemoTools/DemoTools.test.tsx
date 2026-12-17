import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { getCurrentUserId } from '../../services';
import { store } from '../../services/store';
import { DemoTools } from './DemoTools';

// The demo tools dialog (specs/stage-1.md §14.2). The browser behaviour of the native modal
// (focus trap, inert page, Escape) is covered in e2e/demo.spec.ts; jsdom has no showModal.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
});

async function openTools() {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
  render(<DemoTools />);
  await user.click(screen.getByRole('button', { name: 'Demo' }));
  const dialog = screen.getByRole('dialog', { name: 'Demo tools' });
  return { user, dialog };
}

/** The status message, after the short pause that lets a repeated message be read out again. */
async function status(dialog: HTMLElement) {
  await act(() => vi.advanceTimersByTimeAsync(150));
  return within(dialog).getByRole('status').textContent;
}

describe('DemoTools', () => {
  it('lists the two personas first, then everyone else, and switches user', async () => {
    const { user, dialog } = await openTools();
    const switcher = within(dialog).getByRole('combobox', { name: 'Viewing as' });
    const [personas, others] = within(switcher).getAllByRole('group');
    if (!personas || !others) throw new Error('missing option groups');
    expect(within(personas).getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Lena Park (musician)',
      'Marisol Vega (organizer)',
    ]);
    expect(within(others).getAllByRole('option')).toHaveLength(store.users.length - 2);

    await user.selectOptions(switcher, 'u11');
    expect(getCurrentUserId()).toBe('u11');
    // Announced inside the dialog: outside it, the page is inert while the dialog is open.
    expect(await status(dialog)).toBe('Now viewing as Marisol Vega');
    vi.useRealTimers();
  });

  it('asks before resetting, keeps focus on a button throughout, and announces the reset', async () => {
    const { user, dialog } = await openTools();
    await user.selectOptions(within(dialog).getByRole('combobox', { name: 'Viewing as' }), 'u11');

    await user.click(within(dialog).getByRole('button', { name: 'Reset demo data…' }));
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(within(dialog).getByRole('button', { name: 'Reset demo data…' })).toHaveFocus();
    expect(getCurrentUserId()).toBe('u11');

    await user.click(within(dialog).getByRole('button', { name: 'Reset demo data…' }));
    await user.click(within(dialog).getByRole('button', { name: 'Reset demo data' }));
    expect(getCurrentUserId()).toBe('u1');
    expect(within(dialog).getByRole('button', { name: 'Reset demo data…' })).toHaveFocus();
    expect(await status(dialog)).toBe('Demo data reset');
    expect(within(dialog).getByText(/^Data generated on /)).toBeInTheDocument();
    vi.useRealTimers();
  });
});
