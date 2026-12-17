import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { deferred } from '../../test/deferred';
import { INTEREST_ERROR_MESSAGE, InterestButton } from './InterestButton';

describe('InterestButton', () => {
  it.each([
    ['gig', 'I’m interested', 'Interested'],
    ['collaboration', 'Apply', 'Applied'],
    ['jam', 'Join the jam', 'You’re in'],
    ['replacement', 'Apply to sub', 'Applied'],
  ] as const)('%s: "%s" switches to "%s"', async (type, cta, activeCta) => {
    const user = userEvent.setup();
    const onChange = vi.fn((interested: boolean) => Promise.resolve({ interested, count: 1 }));
    render(<InterestButton type={type} interested={false} count={0} onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: cta }));
    expect(screen.getByRole('button', { name: activeCta })).toHaveAttribute('aria-pressed', 'true');
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('updates the count at once, then adopts the saved count', async () => {
    const user = userEvent.setup();
    const save = deferred<{ interested: boolean; count: number }>();
    render(<InterestButton type="gig" interested={false} count={2} onChange={() => save.promise} />);
    await user.click(screen.getByRole('button', { name: 'I’m interested' }));
    expect(screen.getByText('3 interested')).toBeInTheDocument();
    await act(async () => {
      save.resolve({ interested: true, count: 4 });
      await save.promise;
    });
    expect(screen.getByText('4 interested')).toBeInTheDocument();
  });

  it('takes a response back', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn((interested: boolean) => Promise.resolve({ interested, count: 0 }));
    render(<InterestButton type="jam" interested count={1} onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: 'You’re in' }));
    expect(screen.getByRole('button', { name: 'Join the jam' })).toHaveAttribute('aria-pressed', 'false');
    expect(onChange).toHaveBeenCalledWith(false);
  });

  it('rolls back and announces an error when saving fails', async () => {
    const user = userEvent.setup();
    render(<InterestButton type="gig" interested={false} count={2} onChange={() => Promise.reject(new Error('offline'))} />);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    await user.click(screen.getByRole('button'));
    expect(await screen.findByRole('status')).toHaveTextContent(INTEREST_ERROR_MESSAGE);
    expect(screen.getByRole('button', { name: 'I’m interested' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('2 interested')).toBeInTheDocument();
  });
});
