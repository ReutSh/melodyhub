import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deferred } from '../../test/deferred';
import { OpportunityValidationError } from '../../utils/opportunityValidation';
import { OpportunityForm, PUBLISH_ERROR_MESSAGE } from './OpportunityForm';

const NOW = new Date('2027-01-01T18:00:00.000Z');

// Every browser zone (about 400) makes jsdom's role queries several times slower. These tests only need
// a few "other" zones; the full list is exercised in the browser tests (e2e/accessibility.spec.ts).
const supportedValuesOf = Intl.supportedValuesOf.bind(Intl);
beforeEach(() => {
  vi.spyOn(Intl, 'supportedValuesOf').mockImplementation((key) =>
    key === 'timeZone' ? ['Africa/Abidjan', 'Asia/Tokyo', 'Pacific/Auckland'] : supportedValuesOf(key),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
});

function setup(onSubmit = vi.fn(() => Promise.resolve())) {
  const user = userEvent.setup();
  render(<OpportunityForm now={NOW} viewerZone="America/Chicago" onSubmit={onSubmit} />);
  return { user, onSubmit };
}

const chooseType = (user: UserEvent, name: RegExp) => user.click(screen.getByRole('radio', { name }));
const field = (name: string | RegExp) => screen.getByRole('textbox', { name });
const queryField = (name: string | RegExp) => screen.queryByRole('textbox', { name });
const publish = () => screen.getByRole('button', { name: /Publish/ });

async function fillGig(user: UserEvent) {
  await chooseType(user, /^Gig/);
  await user.type(field('Title'), 'Drummer for a Friday gig');
  await user.type(field('Description'), 'Two sets of soul covers, charts provided.');
  await user.type(screen.getByLabelText('Date'), '2027-01-15');
  await user.type(screen.getByLabelText('Start time'), '20:00');
  await user.type(field('Location'), 'The Corner Bar, Austin');
  await user.type(field('Musicians needed'), '1');
  await user.type(field('Instruments or roles'), 'drums, percussion');
  await user.click(screen.getByRole('radio', { name: 'No, unpaid' }));
}

describe('OpportunityForm: choosing a type', () => {
  it('shows five type cards with their descriptions, and no fields until one is chosen', () => {
    setup();
    const group = screen.getByRole('group', { name: /Choose a type/ });
    expect(within(group).getAllByRole('radio')).toHaveLength(5);
    expect(screen.getByRole('radio', { name: /^Event/ })).toHaveAccessibleDescription('A show, workshop or open mic to attend');
    expect(screen.getByRole('radio', { name: /^Replacement/ })).toHaveAccessibleDescription('Find a sub for a booked gig');
    expect(queryField('Title')).not.toBeInTheDocument();
    expect(screen.getByText('Choose a type to see what to fill in.')).toBeInTheDocument();
  });

  it('gig: roles and a paid question; pay fields appear only when paid', async () => {
    const { user } = setup();
    await chooseType(user, /^Gig/);
    expect(field('Instruments or roles')).toHaveAccessibleDescription('Separate with commas');
    expect(queryField('Genres')).not.toBeInTheDocument();
    expect(queryField('Amount')).not.toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Yes, it’s paid' }));
    expect(field('Amount')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Currency' })).toHaveValue('USD');
    expect(screen.getByRole('combobox', { name: 'How it’s paid' })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'No, unpaid' }));
    expect(queryField('Amount')).not.toBeInTheDocument();
  });

  it('collaboration: optional date and time, its own labels, and genres', async () => {
    const { user } = setup();
    await chooseType(user, /^Collaboration/);
    expect(screen.getByLabelText('Date (optional)')).toBeInTheDocument();
    expect(screen.getByLabelText('Start time (optional)')).toBeInTheDocument();
    expect(field('Project description')).toBeInTheDocument();
    expect(field('Location, or Remote')).toBeInTheDocument();
    expect(field('Collaborators needed')).toBeInTheDocument();
    expect(field('Skills or instruments')).toBeInTheDocument();
    expect(field('Genres')).toBeInTheDocument();
  });

  it('jam: optional instruments, genres, a fee instead of pay', async () => {
    const { user } = setup();
    await chooseType(user, /^Jam session/);
    expect(field(/^Instruments welcome\s*\(optional\)$/)).toBeInTheDocument();
    expect(field('Participants needed')).toBeInTheDocument();
    expect(field('Genres')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Is it paid?' })).not.toBeInTheDocument();
    expect(field(/^Participation fee\s*\(optional\)$/)).toBeInTheDocument();
  });

  it('replacement: the replaced role and gig details, and pay that is always required', async () => {
    const { user } = setup();
    await chooseType(user, /^Replacement/);
    expect(queryField(/Instruments or roles|Skills/)).not.toBeInTheDocument();
    expect(field('Instrument or role being replaced')).toBeInTheDocument();
    expect(field('Original gig details')).toBeInTheDocument();
    expect(field('Venue')).toBeInTheDocument();
    expect(field('Replacements needed')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Is it paid?' })).not.toBeInTheDocument();
    expect(screen.getByText('Replacements are always paid')).toBeInTheDocument();
    // The note is linked to the pay fields.
    expect(field('Amount')).toHaveAccessibleDescription('Replacements are always paid');
    expect(screen.getByRole('combobox', { name: 'How it’s paid' })).toHaveAccessibleDescription('Replacements are always paid');
  });

  it('asks for the time zone, starting at the viewer’s, with common zones first (specs/product.md §16)', async () => {
    const { user } = setup();
    await chooseType(user, /^Gig/);
    const zone = screen.getByRole('combobox', { name: 'Time zone' });
    expect(zone).toHaveValue('America/Chicago');
    expect(zone).toHaveAccessibleDescription('Where it happens. Everyone sees the times in their own zone.');
    const groups = within(zone).getAllByRole('group');
    expect(groups.map((group) => group.getAttribute('label'))).toEqual(['Common time zones', 'All time zones']);
    const [common] = groups;
    if (!common) throw new Error('no option groups');
    expect(within(common).getAllByRole('option')[0]).toHaveTextContent('America/Chicago');
    // The earliest date offered is today where it happens: Jan 1 in Chicago, already Jan 2 in Tokyo.
    expect(screen.getByLabelText('Date')).toHaveAttribute('min', '2027-01-01');
    await user.selectOptions(zone, 'Asia/Tokyo');
    expect(screen.getByLabelText('Date')).toHaveAttribute('min', '2027-01-02');
  });

  it('keeps values from fields that were removed, so switching back restores them', async () => {
    const { user } = setup();
    await chooseType(user, /^Collaboration/);
    await user.type(field('Genres'), 'soul, funk');
    await user.type(field('Title'), 'Find a singer');
    await chooseType(user, /^Gig/);
    expect(queryField('Genres')).not.toBeInTheDocument();
    expect(field('Title')).toHaveValue('Find a singer');
    await chooseType(user, /^Collaboration/);
    expect(field('Genres')).toHaveValue('soul, funk');
  });

  it('previews parsed tags, hidden from assistive tech', async () => {
    const { user } = setup();
    await chooseType(user, /^Gig/);
    await user.type(field('Instruments or roles'), 'drums,  bass ,,drums');
    const preview = screen.getByText('bass').closest('ul');
    expect(preview).toHaveAttribute('aria-hidden', 'true');
    expect(preview?.children).toHaveLength(2);
  });

  it('contact: email and phone ask for the value with the right input type', async () => {
    const { user } = setup();
    await chooseType(user, /^Gig/);
    expect(screen.getByRole('radio', { name: 'Message me on MelodyHub' })).toBeChecked();
    expect(queryField('Email address')).not.toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Email' }));
    expect(field('Email address')).toHaveAttribute('type', 'email');
    await user.click(screen.getByRole('radio', { name: 'Phone' }));
    expect(screen.getByRole('textbox', { name: 'Phone number' })).toHaveAttribute('type', 'tel');
  });
});

describe('OpportunityForm: errors', () => {
  it('shows a field’s error once it has been left, and clears it when fixed', async () => {
    const { user } = setup();
    await chooseType(user, /^Gig/);
    await user.type(field('Title'), 'Gig');
    expect(field('Title')).not.toHaveAttribute('aria-invalid');
    await user.tab();
    expect(field('Title')).toHaveAttribute('aria-invalid', 'true');
    expect(field('Title')).toHaveAccessibleDescription('5 to 100 characters Make the title at least 5 characters.');
    await user.type(field('Title'), ' night');
    expect(field('Title')).not.toHaveAttribute('aria-invalid');
  });

  it('radio groups show their error once left without a choice', async () => {
    const { user } = setup();
    await chooseType(user, /^Gig/);
    const yes = screen.getByRole('radio', { name: 'Yes, it’s paid' });
    yes.focus();
    await user.tab();
    expect(yes).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Say whether it’s paid.')).toBeInTheDocument();
  });

  it('on submit: every error, and a focused summary linking to each field', async () => {
    const { user, onSubmit } = setup();
    await chooseType(user, /^Replacement/);
    await user.click(publish());
    expect(onSubmit).not.toHaveBeenCalled();
    const summary = screen.getByRole('group', { name: /^Fix \d+ things before publishing$/ });
    expect(summary).toHaveFocus();
    const links = within(summary).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      'Add a title.',
      'Add a description.',
      'Choose a date.',
      'Choose a start time.',
      'Add a location.',
      'Enter how many musicians you need.',
      'Say which instrument or role needs a sub.',
      'Add a description of the original gig.',
      'Replacements are always paid: add the amount.',
      'Choose how it’s paid.',
    ]);
    await user.click(links[1] ?? publish());
    expect(field('Description')).toHaveFocus();
  });

  it('requires a type before anything else', async () => {
    const { user } = setup();
    await user.click(publish());
    expect(screen.getByRole('link', { name: 'Choose a type of opportunity.' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /^Gig/ })).toHaveAttribute('aria-invalid', 'true');
  });

  it('only the chosen type’s fields are validated', async () => {
    const { user, onSubmit } = setup();
    await fillGig(user);
    // Switch to collaboration and back: nothing left over from it blocks the gig.
    await chooseType(user, /^Collaboration/);
    await chooseType(user, /^Gig/);
    await user.click(publish());
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

describe('OpportunityForm: publishing', () => {
  it('submits the parsed input', async () => {
    const { user, onSubmit } = setup();
    await fillGig(user);
    await user.click(publish());
    expect(onSubmit).toHaveBeenCalledWith({
      type: 'gig',
      title: 'Drummer for a Friday gig',
      description: 'Two sets of soul covers, charts provided.',
      eventDate: '2027-01-15',
      startTime: '20:00',
      timeZone: 'America/Chicago',
      format: 'in_person',
      location: 'The Corner Bar, Austin',
      waitlistEnabled: false,
      musiciansNeeded: 1,
      roles: ['drums', 'percussion'],
      compensation: { paid: false },
      contact: { method: 'message' },
    });
  });

  it('event: a kind, capacity or no limit, a waitlist and a price; no pay or roles', async () => {
    const { user } = setup();
    await chooseType(user, /^Event/);
    expect(screen.getByRole('group', { name: 'What kind of event?' })).toBeInTheDocument();
    expect(field('Capacity')).toBeInTheDocument();
    expect(queryField('Instruments or roles')).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Is it paid?' })).not.toBeInTheDocument();
    expect(field(/^Ticket price/)).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'No limit' }));
    expect(queryField('Capacity')).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'When it’s full, keep a waitlist?' })).not.toBeInTheDocument();
  });

  it('online: no location, an optional link', async () => {
    const { user } = setup();
    await chooseType(user, /^Gig/);
    expect(field('Location')).toBeInTheDocument();
    expect(queryField(/^Online link/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Online' }));
    expect(queryField('Location')).not.toBeInTheDocument();
    expect(field(/^Online link/)).toBeInTheDocument();
  });

  it('shows "Publishing…" while saving, and ignores more submits', async () => {
    const save = deferred<undefined>();
    const { user, onSubmit } = setup(vi.fn(() => save.promise));
    await fillGig(user);
    await user.click(publish());
    expect(publish()).toHaveTextContent('Publishing…');
    expect(publish()).toHaveAttribute('aria-disabled', 'true');
    await user.click(publish());
    expect(onSubmit).toHaveBeenCalledTimes(1);
    await act(async () => {
      save.resolve(undefined);
      await save.promise;
    });
    expect(publish()).toHaveTextContent('Publish opportunity');
  });

  it('shows field errors the service returns, the same way', async () => {
    const onSubmit = vi.fn(() => Promise.reject(new OpportunityValidationError({ location: 'We couldn’t find that venue.' })));
    const { user } = setup(onSubmit);
    await fillGig(user);
    await user.click(publish());
    expect(await screen.findByRole('link', { name: 'We couldn’t find that venue.' })).toBeInTheDocument();
    expect(field('Location')).toHaveAttribute('aria-invalid', 'true');
    // Editing the field clears the service's error.
    await user.type(field('Location'), '!');
    expect(field('Location')).not.toHaveAttribute('aria-invalid');
  });

  it('shows a general message when publishing fails for another reason', async () => {
    const { user } = setup(vi.fn(() => Promise.reject(new Error('offline'))));
    await fillGig(user);
    await user.click(publish());
    expect(await screen.findByRole('alert')).toHaveTextContent(PUBLISH_ERROR_MESSAGE);
    expect(publish()).not.toHaveAttribute('aria-disabled');
  });

  it('an end time earlier than the start says "Ends the next day", announced and tied to the field', async () => {
    const { user } = setup();
    await chooseType(user, /^Gig/);
    await user.type(screen.getByLabelText('Start time'), '22:00');
    const end = screen.getByLabelText(/^End time/);
    await user.type(end, '23:00');
    expect(screen.queryByText('Ends the next day')).not.toBeInTheDocument();
    await user.clear(end);
    await user.type(end, '01:00');
    const note = screen.getByRole('status');
    expect(note).toHaveTextContent('Ends the next day');
    expect(end.getAttribute('aria-describedby')?.split(' ')).toContain(note.id);
  });
});
