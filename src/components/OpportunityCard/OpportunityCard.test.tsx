import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { getOpportunityById } from '../../services';
import { renderWithRouter } from '../../test/render';
import type { OpportunityWithDetails } from '../../types';
import { BackLabelProvider } from '../BackLabelProvider';
import { OpportunityCard } from './OpportunityCard';
import type { OpportunityCardProps } from './OpportunityCard';

const NOW = new Date('2027-01-01T12:00:00.000Z');

async function load(id: string): Promise<OpportunityWithDetails> {
  const opportunity = await getOpportunityById(id);
  if (!opportunity) throw new Error(`missing ${id}`);
  return opportunity;
}

function renderCard(opportunity: OpportunityWithDetails, props: Partial<OpportunityCardProps> = {}) {
  return renderWithRouter(
    <BackLabelProvider label="the feed">
      <OpportunityCard
        opportunity={opportunity}
        variant="compact"
        currentUserId="u1"
        onInterestChange={vi.fn()}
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
  it('compact gig: badge, title, facts and the call to action', async () => {
    renderCard(await load('o9'), { currentUserId: 'u2' });
    const card = screen.getByRole('article', { name: /^Twelve horn players/ });
    expect(within(card).getByText('Gig')).toBeInTheDocument();
    expect(within(card).getByRole('heading', { level: 2 })).toHaveTextContent(/^Twelve horn players/);
    expect(facts()).toEqual([
      'Sat, Feb 27 · 7:30–10:30 PM',
      'Warehouse 9, Jaffa Port, Tel Aviv-Yafo',
      expect.stringMatching(/^21 musicianstrumpet/),
      'Paid · ₪1,200 per musician',
    ]);
    expect(within(card).getByRole('list', { name: 'Instruments and roles' }).children).toHaveLength(8);
    expect(within(card).getByRole('button', { name: 'I’m interested' })).toHaveAttribute('aria-pressed', 'false');
    expect(within(card).getByText('2 interested')).toBeInTheDocument();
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
    // Lena (u1) already joined this one.
    expect(screen.getByRole('button', { name: 'You’re in' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('a viewer elsewhere sees their own time, and the venue’s', async () => {
    renderCard(await load('o5'), { viewerZone: 'America/New_York' });
    expect(screen.getByText('Mon, Jan 11 · 1:00–4:00 PM your time (7:00–10:00 PM in Berlin)')).toBeInTheDocument();
  });

  it('a collaboration without a date reads "Flexible dates" and is unpaid', async () => {
    renderCard(await load('o3'));
    expect(facts()).toEqual(['Flexible dates', 'Remote', expect.stringMatching(/^1 collaborator/), 'Unpaid', 'lo-fiR&Bneo-soul']);
    expect(screen.getByRole('button', { name: 'Apply' })).toBeInTheDocument();
  });

  it('after the date: a "Date passed" badge, and the button is replaced by text', async () => {
    renderCard(await load('o5'), { now: new Date('2027-01-12T10:00:00.000Z') });
    expect(screen.getByText('Date passed')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText('This date has passed · 3 interested')).toBeInTheDocument();
  });

  it('the author sees their response count instead of the button', async () => {
    renderCard(await load('o1'), { currentUserId: 'u1' });
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText('Your opportunity · 2 interested')).toBeInTheDocument();
  });

  it('tells the author people message them, with no button', async () => {
    const own = await load('o1');
    renderCard(own, { variant: 'full', currentUserId: own.authorId, onMessageAuthor: vi.fn(() => Promise.resolve()) });
    expect(screen.getByText('People message you on MelodyHub')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Message / })).not.toBeInTheDocument();
  });

  it('opens the conversation with "Message {name}", and shows why it can’t', async () => {
    const onMessageAuthor = vi
      .fn<() => Promise<void>>()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(Object.assign(new Error('Kofi Mensah isn’t accepting new messages'), { name: 'MessagingPermissionError' }));
    const { user } = renderCard(await load('o3'), { variant: 'full', currentUserId: 'u1', onMessageAuthor });
    const button = screen.getByRole('button', { name: 'Message Kofi Mensah' });
    await user.click(button);
    expect(onMessageAuthor).toHaveBeenCalledTimes(1);
    await user.click(button);
    expect(await screen.findByRole('alert')).toHaveTextContent('Kofi Mensah isn’t accepting new messages');
  });

  it('saves responses through the screen’s function, with the opportunity id', async () => {
    const onInterestChange = vi.fn(() => Promise.resolve({ interested: true, count: 3 }));
    const { user } = renderCard(await load('o1'), { currentUserId: 'u2', onInterestChange });
    await user.click(screen.getByRole('button', { name: 'I’m interested' }));
    expect(onInterestChange).toHaveBeenCalledWith('o1', true);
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
