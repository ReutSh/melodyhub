import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { OpportunityQuery } from '../../types';
import { OpportunityFilters } from './OpportunityFilters';

function setup(query: OpportunityQuery = {}) {
  const onChange = vi.fn<(query: OpportunityQuery) => void>();
  const user = userEvent.setup();
  const view = render(<OpportunityFilters query={query} genres={['jazz', 'metal']} onChange={onChange} />);
  return { onChange, user, ...view };
}

describe('OpportunityFilters (the hub’s filters)', () => {
  it('shows the query: checked types, the genre, the format and "show past"', () => {
    setup({ types: ['event', 'jam'], genre: 'jazz', format: 'online', past: true, location: 'Brooklyn' });
    expect(screen.getByRole('checkbox', { name: 'Events (all)' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Jam sessions' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Gigs' })).not.toBeChecked();
    expect(screen.getByRole('combobox', { name: 'Genre' })).toHaveValue('jazz');
    expect(screen.getByRole('radio', { name: 'Online' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Show past' })).toBeChecked();
    expect(screen.getByRole('textbox', { name: 'Location' })).toHaveValue('Brooklyn');
  });

  it('applies each change at once, keeping the type order', async () => {
    const { user, onChange } = setup({ types: ['event'] });
    await user.click(screen.getByRole('checkbox', { name: 'Gigs' }));
    expect(onChange).toHaveBeenLastCalledWith({ types: ['gig', 'event'] });
    await user.click(screen.getByRole('checkbox', { name: 'Events (all)' }));
    expect(onChange).toHaveBeenLastCalledWith({ types: undefined });
    await user.selectOptions(screen.getByRole('combobox', { name: 'Genre' }), 'metal');
    expect(onChange).toHaveBeenLastCalledWith({ types: ['event'], genre: 'metal' });
    await user.click(screen.getByRole('radio', { name: 'In person' }));
    expect(onChange).toHaveBeenLastCalledWith({ types: ['event'], format: 'in_person' });
  });

  it('applies the location on Enter or leaving the field, not on every key', async () => {
    const { user, onChange } = setup();
    await user.type(screen.getByRole('textbox', { name: 'Location' }), 'Berlin');
    expect(onChange).not.toHaveBeenCalled();
    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenLastCalledWith({ location: 'Berlin' });
  });

  it('applies a date on leaving the field, once, not on every change', () => {
    const { onChange } = setup();
    const from = screen.getByLabelText('From');
    fireEvent.change(from, { target: { value: '0002-01-01' } });
    fireEvent.change(from, { target: { value: '2027-01-01' } });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.blur(from);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith({ from: '2027-01-01' });
  });

  it('follows the query when it changes from outside (Back, a removed chip)', () => {
    const { rerender } = setup({ location: 'Berlin' });
    rerender(<OpportunityFilters query={{}} genres={[]} onChange={vi.fn()} />);
    expect(screen.getByRole('textbox', { name: 'Location' })).toHaveValue('');
  });
});
