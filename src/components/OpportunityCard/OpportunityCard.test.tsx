import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { getOpportunityById } from '../../services';
import { MOCK_NOW } from '../../test/demo';
import { renderWithRouter } from '../../test/render';
import type { OpportunityWithDetails, Participation } from '../../types';
import { BackLabelProvider } from '../BackLabelProvider';
import { OpportunityCard } from './OpportunityCard';
import type { OpportunityActions, OpportunityCardProps } from './OpportunityCard';

const NOW = new Date('2027-01-01T12:00:00.000Z');

async function load(id: string): Promise<OpportunityWithDetails> {
  const opportunity = await getOpportunityById(id);
  if (!opportunity) throw new Error(`missing ${id}`);
  return opportunity;
}

const row = (fields: Partial<Participation>): Participation => ({
  id: 'p',
  opportunityId: 'o',
  userId: 'u1',
  kind: 'rsvp',
  status: 'confirmed',
  createdAt: NOW.toISOString(),
  updatedAt: NOW.toISOString(),
  ...fields,
});

const fakeActions = (overrides: Partial<OpportunityActions> = {}): OpportunityActions => ({
  respond: vi.fn((id: string) => Promise.resolve(row({ opportunityId: id }))),
  withdraw: vi.fn((id: string) => Promise.resolve(row({ opportunityId: id, status: 'withdrawn' }))),
  setSaved: vi.fn((_id: string, saved: boolean) => Promise.resolve({ saved })),
  ...overrides,
});

function renderCard(opportunity: OpportunityWithDetails, props: Partial<OpportunityCardProps> = {}) {
  return renderWithRouter(
    <BackLabelProvider label="the feed">
      <OpportunityCard
        opportunity={opportunity}
        variant="compact"
        actions={fakeActions()}
        now={NOW}
        // Unless a test says otherwise, the viewer is where it happens, so times read as at the venue.
        viewerZone={opportunity.timeZone ?? 'UTC'}
        {...props}
      />
    </BackLabelProvider>,
    { path: '/feed' },
  );
}

/** The text of the facts list, one row per entry. */
const facts = () =>
  within(screen.getByRole('article'))
    .getAllByRole('definition')
    .map((dd) => dd.textContent);

describe('OpportunityCard', () => {
  it('compact gig: badge, title, facts, deadline, spots, the action and Save', async () => {
    renderCard(await load('o9'));
    const card = screen.getByRole('article', { name: /^Twelve horn players/ });
    expect(within(card).getByText('Gig')).toBeInTheDocument();
    expect(within(card).getByRole('heading', { level: 2 })).toHaveTextContent(/^Twelve horn players/);
    expect(facts()).toEqual([
      'Tue, Feb 9 · 7:30–10:30 PM',
      'Warehouse 9, Jaffa Port, Tel Aviv-Yafo',
      expect.stringMatching(/^21 musicianstrumpet/),
      'Paid · ₪1,200 per musician',
    ]);
    expect(within(card).getByRole('list', { name: 'Instruments and roles' }).children).toHaveLength(8);
    expect(within(card).getByText('Apply by Fri, Jan 15 · 1 of 21 spots filled')).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Apply' })).toBeInTheDocument();
    // Lena saved this one.
    expect(within(card).getByRole('button', { name: /^Saved/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('compact: the stretched link opens the opportunity and remembers where Back goes', async () => {
    const { user, router } = renderCard(await load('o3'));
    await user.click(screen.getByRole('link', { name: 'Open opportunity: Remote: vocalist for a lo-fi EP' }));
    expect(router.state.location.pathname).toBe('/opportunities/o3');
    expect(router.state.location.state).toEqual({ from: { pathname: '/feed', search: '', label: 'the feed' } });
  });

  it('a replacement leads with its pay and names the replaced role', async () => {
    renderCard(await load('o7'));
    expect(facts()).toEqual([
      'Paid · £300 per performance',
      'Fri, Feb 12 · 9:00–10:30 PM',
      'The Deaf Institute, Manchester',
      '1 replacement · Drums',
    ]);
    expect(screen.getByRole('button', { name: 'Apply to sub' })).toBeInTheDocument();
  });

  it('a jam with no roles welcomes all instruments and shows its fee and genres', async () => {
    renderCard(await load('o5'));
    expect(facts()).toEqual([
      'Mon, Jan 11 · 7:00–10:00 PM',
      'Rehearsal room 4, Berlin-Neukölln',
      '8 participants · All instruments welcome',
      'Fee · €10',
      'metalprogressive',
    ]);
    expect(screen.getByRole('list', { name: 'Genres' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Join the jam' })).toBeInTheDocument();
  });

  it('a viewer elsewhere sees their own time, and the venue’s', async () => {
    renderCard(await load('o5'), { viewerZone: 'America/New_York' });
    expect(screen.getByText('Mon, Jan 11 · 1:00–4:00 PM your time (7:00–10:00 PM in Berlin)')).toBeInTheDocument();
  });

  it('an online collaboration without a date; my pending application, with Withdraw', async () => {
    renderCard(await load('o3'));
    expect(facts()).toEqual(['Flexible dates', 'Online', expect.stringMatching(/^1 collaborator/), 'Unpaid', 'lo-fiR&Bneo-soul']);
    expect(screen.getByText('Applied · Pending')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Withdraw application' })).toBeInTheDocument();
  });

  it('after the date: a "Date passed" badge, and the action is replaced by text', async () => {
    renderCard(await load('o5'), { now: new Date('2027-01-12T10:00:00.000Z') });
    expect(screen.getByText('Date passed')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Join the jam' })).not.toBeInTheDocument();
    expect(screen.getByText('This date has passed')).toBeInTheDocument();
  });

  it('the organizer sees pending applicants (compact), or Manage and Edit (full), and no Save', async () => {
    const { unmount } = renderCard(await load('o1'));
    expect(screen.getByText('Your opportunity · 2 pending applicants')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Save/ })).not.toBeInTheDocument();
    unmount();
    renderCard(await load('o1'), { variant: 'full' });
    expect(screen.getByRole('link', { name: 'Manage (2 pending)' })).toHaveAttribute('href', '/opportunities/o1/manage');
    expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute('href', '/opportunities/o1/edit');
  });

  it('shows each status as product §13.3 says', async () => {
    const { unmount } = renderCard(await load('o14'), { now: MOCK_NOW });
    const cancelled = screen.getByRole('article');
    expect(within(cancelled).getByText('Cancelled', { selector: 'span' })).toBeInTheDocument();
    expect(within(cancelled).getByRole('heading').querySelector('s')).toHaveTextContent('Rooftop sunset set');
    expect(within(cancelled).getByText(/^Cancelled by the organizer on .*: The rooftop permit fell through$/)).toBeInTheDocument();
    // Lena RSVPed, but there's nothing to withdraw from now.
    expect(within(cancelled).queryByRole('button', { name: 'Not going' })).not.toBeInTheDocument();
    unmount();

    const waitlist = renderCard(await load('o15'), { now: MOCK_NOW });
    expect(screen.getByText('Waitlist open')).toBeInTheDocument();
    expect(screen.getByText('Waitlisted')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Unregister' })).toBeInTheDocument();
    waitlist.unmount();

    const full = renderCard(await load('o17'), { now: MOCK_NOW });
    expect(within(screen.getByRole('article')).getAllByText('Full')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Join the jam' })).not.toBeInTheDocument();
    full.unmount();

    renderCard(await load('o20'), { now: MOCK_NOW });
    expect(screen.getByText('Postponed')).toBeInTheDocument();
    expect(screen.getByText('Postponed: new date to be announced. Waiting for the park permit')).toBeInTheDocument();
    expect(screen.getByText('Responses paused until the new date is set')).toBeInTheDocument();
  });

  it('tells the author people message them, with no button', async () => {
    const own = await load('o1');
    renderCard(own, { variant: 'full', onMessageAuthor: vi.fn(() => Promise.resolve()) });
    expect(screen.getByText('People message you on MelodyHub')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Message / })).not.toBeInTheDocument();
  });

  it('opens the conversation with "Message {name}", and shows why it can’t', async () => {
    const onMessageAuthor = vi
      .fn<() => Promise<void>>()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(Object.assign(new Error('Kofi Mensah isn’t accepting new messages'), { name: 'MessagingPermissionError' }));
    const { user } = renderCard(await load('o3'), { variant: 'full', onMessageAuthor });
    const button = screen.getByRole('button', { name: 'Message Kofi Mensah' });
    await user.click(button);
    expect(onMessageAuthor).toHaveBeenCalledTimes(1);
    await user.click(button);
    expect(await screen.findByRole('alert')).toHaveTextContent('Kofi Mensah isn’t accepting new messages');
  });

  it('RSVP: "Going" at once, with "Not going", and the spots count follows', async () => {
    const actions = fakeActions();
    const { user } = renderCard(await load('o11'), { actions, now: MOCK_NOW });
    expect(screen.getByText('1 of 40 spots filled')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'RSVP' }));
    expect(actions.respond).toHaveBeenCalledWith('o11', {});
    expect(screen.getByText('Going')).toBeInTheDocument();
    expect(screen.getByText('2 of 40 spots filled')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Not going' })).toHaveFocus();
  });

  it('unregistering from an automatically full one frees my spot: open again, focus on Register', async () => {
    const full = { ...(await load('o13')), status: 'full' as const, statusSource: 'auto' as const };
    const { user } = renderCard(full, { now: MOCK_NOW });
    expect(within(screen.getByRole('article')).getAllByText('Full')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Unregister' }));
    expect(await screen.findByRole('button', { name: 'Register' })).toHaveFocus();
    expect(screen.queryByText('Full')).not.toBeInTheDocument();
  });

  it('a failed response goes back, with the rule’s message', async () => {
    const actions = fakeActions({
      respond: vi.fn(() => Promise.reject(Object.assign(new Error('It’s full'), { name: 'OpportunityRuleError' }))),
    });
    const { user } = renderCard(await load('o11'), { actions, now: MOCK_NOW });
    await user.click(screen.getByRole('button', { name: 'RSVP' }));
    expect(await screen.findByText('It’s full')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'RSVP' })).toBeInTheDocument();
    expect(screen.getByText('1 of 40 spots filled')).toBeInTheDocument();
  });

  it('applying asks for an optional message first', async () => {
    const actions = fakeActions({ respond: vi.fn((id: string) => Promise.resolve(row({ opportunityId: id, kind: 'application', status: 'pending' }))) });
    const { user } = renderCard(await load('o7'), { actions });
    await user.click(screen.getByRole('button', { name: 'Apply to sub' }));
    const dialog = screen.getByRole('dialog', { name: 'Apply to sub: Sub drummer for two UK club shows' });
    await user.type(within(dialog).getByRole('textbox', { name: /Message to The Velvet Static/ }), 'I know the songs.');
    expect(within(dialog).getByText('17 of 500 characters')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Send application' }));
    expect(actions.respond).toHaveBeenCalledWith('o7', { message: 'I know the songs.' });
    expect(await screen.findByText('Applied · Pending')).toBeInTheDocument();
  });

  it('Save toggles through the screen’s function', async () => {
    const actions = fakeActions();
    const { user } = renderCard(await load('o12'), { actions });
    await user.click(screen.getByRole('button', { name: /^Save(?!d)/ }));
    expect(actions.setSaved).toHaveBeenCalledWith('o12', true);
    expect(screen.getByRole('button', { name: /^Saved/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('full: the title is the h1, with contact links and the original gig details', async () => {
    renderCard(await load('o7'), { variant: 'full' });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Sub drummer for two UK club shows');
    expect(screen.queryByRole('link', { name: /^Open opportunity/ })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Original gig details' })).toBeInTheDocument();
    expect(screen.getByText(/14-song set/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '+44 161 555 0123' })).toHaveAttribute('href', 'tel:+441615550123');
  });

  it('full: email contact, and the message method', async () => {
    const { unmount } = renderCard(await load('o2'), { variant: 'full' });
    expect(screen.getByRole('link', { name: 'sam.folk@example.com' })).toHaveAttribute('href', 'mailto:sam.folk@example.com');
    unmount();
    // Without a handler (e.g. a preview), the method is still named.
    renderCard(await load('o3'), { variant: 'full' });
    expect(screen.getByText('Message Kofi Mensah on MelodyHub')).toBeInTheDocument();
  });
});
