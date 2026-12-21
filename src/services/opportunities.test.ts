import { afterEach, describe, expect, it, vi } from 'vitest';
import { toInput } from '../test/demo';
import { opportunitiesOf, postsOf } from '../test/feed';
import type { OpportunityInput } from '../types';
import { scheduledStart } from '../utils/opportunity';
import { OpportunityValidationError, opportunityToDraft } from '../utils/opportunityValidation';
import * as delayModule from './delay';
import {
  countPeopleToNotify,
  createOpportunity,
  DEFAULT_USER_ID,
  getFeed,
  getOpportunities,
  getOpportunityById,
  getParticipants,
  listOpportunities,
  respondToOpportunity,
  setCurrentUserId,
  setOpportunitySaved,
  setOpportunityStatus,
  setParticipationStatus,
  updateOpportunity,
  withdrawFromOpportunity,
} from '.';
import { nextOpportunityState } from './opportunityRules';
import { resetStore, store } from './store';

const TODAY = new Date('2027-01-01T12:00:00.000Z');

const validGig: OpportunityInput = {
  type: 'gig',
  title: '  Guitarist for a wedding  ',
  description: 'Three sets of pop covers; charts sent a week ahead.',
  eventDate: '2027-01-20',
  startTime: '17:00',
  timeZone: 'Asia/Jerusalem',
  format: 'in_person',
  location: 'Haifa',
  waitlistEnabled: false,
  musiciansNeeded: 1,
  roles: ['guitar'],
  compensation: { paid: true, amount: 500, currency: 'ILS', basis: 'flat-fee' },
  contact: { method: 'message' },
};

async function opportunity(id: string) {
  const found = await getOpportunityById(id);
  if (!found) throw new Error(`missing ${id}`);
  return found;
}

afterEach(() => {
  resetStore();
  vi.useRealTimers();
});

// The seeded opportunities are checked in mocks.test.ts (specs/stage-1.md §14.8).

describe('read services', () => {
  it('getOpportunities returns every opportunity newest first, with author and responses', async () => {
    const list = await getOpportunities();
    expect(list).toHaveLength(store.opportunities.length);
    const times = list.map((o) => Date.parse(o.createdAt));
    expect(times).toEqual([...times].sort((a, b) => b - a));
    expect(list.find((o) => o.id === 'o15')).toMatchObject({
      author: { id: 'u7' },
      spots: { total: 3, confirmed: 3, waitlisted: 1, pending: 0 },
      myParticipation: { status: 'waitlisted', kind: 'registration' },
      savedByMe: false,
      isMine: false,
    });
    expect(list.find((o) => o.id === 'o1')).toMatchObject({ author: { id: 'u1' }, spots: { total: 2, pending: 2 }, isMine: true });
    expect(list.find((o) => o.id === 'o19')).toMatchObject({ savedByMe: true, myParticipation: { status: 'confirmed', kind: 'rsvp' } });
    expect(list.find((o) => o.id === 'o14')?.spots.total).toBeNull();
  });

  it('getOpportunityById returns null for an unknown id', async () => {
    await expect(getOpportunityById('nope')).resolves.toBeNull();
  });

  it('returns deep copies, so callers cannot change the store', async () => {
    const first = await opportunity('o1');
    if (first.type === 'event') throw new Error('o1 is a gig');
    first.roles.push('kazoo');
    first.title = 'changed';
    first.author.name = 'changed';
    expect(await opportunity('o1')).toMatchObject({
      title: 'Bassist and drummer for a jazz trio residency',
      roles: ['upright bass', 'drums'],
      author: { name: 'Lena Park' },
    });
  });
});

describe('getFeed', () => {
  it('merges posts and opportunities newest first', async () => {
    const feed = await getFeed();
    expect(opportunitiesOf(feed)).toHaveLength(store.opportunities.length);
    expect(postsOf(feed).length).toBeGreaterThanOrEqual(15);
    const times = feed.map((item) => Date.parse(item.kind === 'post' ? item.post.createdAt : item.opportunity.createdAt));
    expect(times).toEqual([...times].sort((a, b) => b - a));
    // The kinds are interleaved by date, not one block after the other.
    const firstOpportunity = feed.findIndex((item) => item.kind === 'opportunity');
    const lastPost = feed.map((item) => item.kind).lastIndexOf('post');
    expect(firstOpportunity).toBeLessThan(lastPost);
  });

  it('puts a newly created opportunity at the top', async () => {
    // Pin the clock after every mock post and opportunity, so the result doesn't depend on today's date.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-01-01T12:00:00Z'));
    const created = await createOpportunity(validGig, TODAY);
    const [top] = await getFeed();
    expect(top).toEqual({ kind: 'opportunity', opportunity: created });
  });
});

describe('createOpportunity', () => {
  it('publishes as the current user, trimmed, with server-assigned fields', async () => {
    const created = await createOpportunity(validGig, TODAY);
    expect(created).toMatchObject({
      type: 'gig',
      title: 'Guitarist for a wedding',
      authorId: DEFAULT_USER_ID,
      author: { id: DEFAULT_USER_ID },
      status: 'open',
      statusSource: 'auto',
      spots: { total: 1, confirmed: 0, waitlisted: 0, pending: 0 },
      isMine: true,
      savedByMe: false,
    });
    expect(created.id).toMatch(/^o-new-/);
    expect(Number.isNaN(Date.parse(created.createdAt))).toBe(false);
    await expect(getOpportunityById(created.id)).resolves.toEqual(created);
  });

  it('stores the local date and times as UTC instants plus the zone (specs/product.md §16)', async () => {
    // Jerusalem is UTC+2 in January.
    const created = await createOpportunity({ ...validGig, endTime: '20:00' }, TODAY);
    expect(created).toMatchObject({ startsAt: '2027-01-20T15:00:00.000Z', endsAt: '2027-01-20T18:00:00.000Z', timeZone: 'Asia/Jerusalem' });
    expect(created).not.toHaveProperty('eventDate');
    expect(created).not.toHaveProperty('endTime');
  });

  it('an end time earlier than the start ends the next day (an overnight gig), even across a clock change', async () => {
    const overnight = await createOpportunity({ ...validGig, startTime: '22:00', endTime: '01:30' }, TODAY);
    expect(overnight).toMatchObject({ startsAt: '2027-01-20T20:00:00.000Z', endsAt: '2027-01-20T23:30:00.000Z' });
    // New York springs forward at 2 AM on 2027-03-14: 10 PM to 3 AM is four hours.
    const dst = await createOpportunity({ ...validGig, eventDate: '2027-03-13', startTime: '22:00', endTime: '03:00', timeZone: 'America/New_York' }, TODAY);
    expect(dst).toMatchObject({ startsAt: '2027-03-14T03:00:00.000Z', endsAt: '2027-03-14T07:00:00.000Z' });
    // Opened for editing, it shows 1:30 and saves back unchanged.
    expect(opportunityToDraft(overnight)).toMatchObject({ eventDate: validGig.eventDate, startTime: '22:00', endTime: '01:30' });
    // 02:30 doesn't exist that night (it becomes 03:30), so an end at 03:00 would come before the start.
    await expect(
      createOpportunity({ ...validGig, eventDate: '2027-03-14', startTime: '02:30', endTime: '03:00', timeZone: 'America/New_York' }, TODAY),
    ).rejects.toMatchObject({ fieldErrors: { endTime: 'That end time comes before the start once the clocks change. Choose a later one.' } });
    await expect(createOpportunity({ ...validGig, endTime: '17:00' }, TODAY)).rejects.toMatchObject({
      fieldErrors: { endTime: 'The end time can’t be the same as the start time.' },
    });
  });

  it('checks "today" where it happens, not where the organizer is', async () => {
    // 23:30 UTC on Jan 1 is already Jan 2 in Jerusalem, but still Jan 1 in Los Angeles.
    const lateNight = new Date('2027-01-01T23:30:00.000Z');
    const jan1 = { ...validGig, eventDate: '2027-01-01', startTime: '23:45' };
    await expect(createOpportunity(jan1, lateNight)).rejects.toMatchObject({ fieldErrors: { eventDate: 'Choose today or a later date.' } });
    await expect(createOpportunity({ ...jan1, timeZone: 'America/Los_Angeles' }, lateNight)).resolves.toMatchObject({
      startsAt: '2027-01-02T07:45:00.000Z',
    });
  });

  it('gives every new opportunity its own id', async () => {
    const a = await createOpportunity(validGig, TODAY);
    const b = await createOpportunity(validGig, TODAY);
    expect(a.id).not.toBe(b.id);
  });

  it('sets what the type decides: a replacement’s roles and a jam’s compensation', async () => {
    const replacement = await createOpportunity(
      {
        ...validGig,
        type: 'replacement',
        replacedRole: ' bass ',
        roles: ['ignored'],
        originalGigDetails: 'Two sets, charts in advance.',
        compensation: { paid: true, amount: 200, currency: 'USD', basis: 'flat-fee' },
      },
      TODAY,
    );
    expect(replacement).toMatchObject({ replacedRole: 'bass', roles: ['bass'] });

    const paidJam = {
      ...validGig,
      type: 'jam',
      roles: [],
      genres: [' blues '],
      compensation: { paid: true, amount: 1, currency: 'USD', basis: 'hourly' },
    } as unknown as OpportunityInput;
    expect(await createOpportunity(paidJam, TODAY)).toMatchObject({ roles: [], genres: ['blues'], compensation: { paid: false } });
  });

  it('stores what a server would: trimmed contact, no empty optional fields, only the type’s own fields', async () => {
    const created = await createOpportunity(
      {
        ...validGig,
        type: 'collaboration',
        eventDate: '',
        startTime: ' ',
        genres: ['soul'],
        participationFee: { amount: 5, currency: 'USD' },
        contact: { method: 'email', value: '  me@example.com ' },
      } as unknown as OpportunityInput,
      TODAY,
    );
    expect(created.contact).toEqual({ method: 'email', value: 'me@example.com' });
    expect(created).not.toHaveProperty('eventDate');
    expect(created).not.toHaveProperty('startTime');
    expect(created).not.toHaveProperty('startsAt');
    expect(created).not.toHaveProperty('participationFee');
  });

  it('rejects invalid input with field errors, and saves nothing', async () => {
    const before = store.opportunities.length;
    const error: unknown = await createOpportunity({ ...validGig, title: 'Hi', eventDate: '2026-12-31' }, TODAY).catch(
      (caught: unknown) => caught,
    );
    expect(error).toBeInstanceOf(OpportunityValidationError);
    expect((error as OpportunityValidationError).fieldErrors).toEqual({
      title: 'Make the title at least 5 characters.',
      eventDate: 'Choose today or a later date.',
    });
    expect(store.opportunities).toHaveLength(before);
  });

  it('rejects an unpaid replacement', async () => {
    const unpaid = {
      ...validGig,
      type: 'replacement',
      replacedRole: 'bass',
      originalGigDetails: 'Two sets, charts in advance.',
      compensation: { paid: false },
    } as unknown as OpportunityInput;
    await expect(createOpportunity(unpaid, TODAY)).rejects.toMatchObject({
      fieldErrors: { amount: 'Replacements are always paid: add the amount.' },
    });
  });

  it('saves nothing when the save fails', async () => {
    const before = store.opportunities.length;
    vi.spyOn(delayModule, 'simulateWrite').mockRejectedValue(new Error('offline'));
    await expect(createOpportunity(validGig, TODAY)).rejects.toThrow('offline');
    expect(store.opportunities).toHaveLength(before);
  });
});

const NOW = new Date('2026-12-16T09:00:00.000Z');

describe('listOpportunities', () => {
  it('leaves out past ones unless asked, and filters by type, including event kinds', async () => {
    const all = await listOpportunities({}, NOW);
    expect(all.map((o) => o.id)).not.toContain('o22');
    expect((await listOpportunities({ past: true }, NOW)).map((o) => o.id)).toContain('o22');
    const events = await listOpportunities({ types: ['event'] }, NOW);
    expect(events.length).toBeGreaterThanOrEqual(5);
    expect(events.every((o) => o.type === 'event')).toBe(true);
    const openMics = await listOpportunities({ types: ['open_mic', 'jam'] }, NOW);
    expect(openMics.every((o) => o.type === 'jam' || (o.type === 'event' && o.eventKind === 'open_mic'))).toBe(true);
    expect(openMics.some((o) => o.type === 'jam')).toBe(true);
  });

  it('searches titles, descriptions, roles and genres; "online" also matches hybrid', async () => {
    expect((await listOpportunities({ q: 'late-night JAZZ' }, NOW)).map((o) => o.id)).toEqual(['o11']);
    expect((await listOpportunities({ q: 'trombone' }, NOW)).map((o) => o.id).sort()).toEqual(['o18', 'o9']);
    const online = await listOpportunities({ format: 'online' }, NOW);
    expect(online.map((o) => o.format)).toContain('hybrid');
    expect(online.every((o) => o.format !== 'in_person')).toBe(true);
  });

  it('sorts soonest first by default, undated last; and by deadline, undated last', async () => {
    const soonest = await listOpportunities({}, NOW);
    // A postponement to a date to be announced (o20) counts as undated.
    const dated = soonest.map((o) => scheduledStart(o)).filter((s) => s !== undefined);
    expect(dated).toEqual([...dated].sort());
    const last = soonest.at(-1);
    expect(last && scheduledStart(last)).toBeUndefined();
    expect(soonest.findIndex((o) => o.id === 'o20')).toBeGreaterThan(soonest.findIndex((o) => o.startsAt && o.status !== 'postponed'));
    const byDeadline = await listOpportunities({ sort: 'deadline' }, NOW);
    expect(byDeadline[0]?.id).toBe('o2');
    expect(byDeadline.at(-1)?.deadline).toBeUndefined();
  });
});

describe('nextOpportunityState', () => {
  const rows = () => structuredClone(store.participations);
  const find = (id: string) => {
    const found = store.opportunities.find((o) => o.id === id);
    if (!found) throw new Error(id);
    return found;
  };

  it('agrees with every seeded automatic status', () => {
    for (const o of store.opportunities) {
      if (o.statusSource === 'auto') expect(nextOpportunityState(o, rows()), o.id).toEqual({ status: o.status, promotions: [] });
    }
  });

  it('returns an organizer’s status unchanged, with no promotions', () => {
    const marked = { ...find('o16'), status: 'full' as const, statusSource: 'organizer' as const };
    expect(nextOpportunityState(marked, rows())).toEqual({ status: 'full', promotions: [] });
  });

  it('promotes the first waitlisted registration when a spot opens, and reopens', () => {
    const participations = rows().map((p) => (p.id === 'pa20' ? { ...p, status: 'withdrawn' as const } : p));
    const result = nextOpportunityState(find('o15'), participations);
    expect(result.promotions.map((p) => p.id)).toEqual(['pa23']);
    // Still filled after the promotion, so the waitlist stays open.
    expect(result.status).toBe('waitlist');
    const two = participations.map((p) => (p.id === 'pa21' ? { ...p, status: 'withdrawn' as const } : p));
    expect(nextOpportunityState(find('o15'), two)).toMatchObject({ status: 'open' });
  });

  it('never promotes applications: the organizer chooses', () => {
    const o6 = find('o6');
    const asGig = { ...find('o18'), musiciansNeeded: 1 };
    const waiting = rows().map((p) => (p.opportunityId === 'o18' && p.userId === 'u2' ? { ...p, status: 'waitlisted' as const } : p));
    expect(nextOpportunityState(asGig, waiting).promotions).toEqual([]);
    expect(nextOpportunityState(asGig, waiting).status).toBe('open');
    expect(o6.status).toBe('waitlist');
  });

  it('is full without a waitlist, and waitlist with one, once confirmed people fill the spots', () => {
    const o16 = find('o16');
    const full = [...rows(), { ...rows()[0], id: 'x', opportunityId: 'o16', userId: 'u9', kind: 'registration' as const, status: 'confirmed' as const } as (typeof store.participations)[number]];
    expect(nextOpportunityState(o16, full).status).toBe('full');
    expect(nextOpportunityState({ ...o16, waitlistEnabled: true }, full).status).toBe('waitlist');
  });
});

describe('respondToOpportunity', () => {
  it('RSVPs to a show (confirmed), and is idempotent', async () => {
    const first = await respondToOpportunity('o11', {}, NOW);
    expect(first).toMatchObject({ kind: 'rsvp', status: 'confirmed', userId: DEFAULT_USER_ID });
    expect(await respondToOpportunity('o11', {}, NOW)).toEqual(first);
    expect((await opportunity('o11')).spots.confirmed).toBe(2);
  });

  it('applies with a message, pending until the organizer decides', async () => {
    const row = await respondToOpportunity('o7', { message: '  I know the songs.  ' }, NOW);
    expect(row).toMatchObject({ kind: 'application', status: 'pending', message: 'I know the songs.' });
  });

  it('fills the last spot of an event and flips its status to full', async () => {
    await respondToOpportunity('o16', {}, NOW);
    expect(await opportunity('o16')).toMatchObject({ status: 'full', spots: { confirmed: 4 } });
  });

  it('joins the waitlist when the waitlist is open', async () => {
    setCurrentUserId('u5');
    expect(await respondToOpportunity('o15', {}, NOW)).toMatchObject({ status: 'waitlisted' });
  });

  it('enforces every rule (stage-1 §14.5)', async () => {
    const reject = (id: string, message: string) => expect(respondToOpportunity(id, {}, NOW)).rejects.toThrow(message);
    await reject('o1', 'You can’t respond to your own opportunity');
    await reject('o17', 'It’s full');
    await reject('o14', 'Cancelled');
    await reject('o20', 'Responses paused until the new date is set');
    await reject('o22', 'This date has passed');
    await reject('o18', 'The organizer has already decided');
    // A deadline that has passed.
    const deadline = store.opportunities.find((o) => o.id === 'o2')?.deadline ?? '';
    await expect(respondToOpportunity('o2', {}, new Date(Date.parse(deadline) + 1000))).rejects.toThrow('Applications closed');
    await expect(respondToOpportunity('o7', { message: 'x'.repeat(501) }, NOW)).rejects.toThrow('500 characters');
  });

  it('saves nothing when the save fails', async () => {
    const before = structuredClone(store.participations);
    vi.spyOn(delayModule, 'simulateWrite').mockRejectedValue(new Error('offline'));
    await expect(respondToOpportunity('o11', {}, NOW)).rejects.toThrow('offline');
    expect(store.participations).toEqual(before);
  });
});

describe('withdrawFromOpportunity', () => {
  it('withdraws, frees the spot, and lets you respond again later', async () => {
    expect(await withdrawFromOpportunity('o13', NOW)).toMatchObject({ status: 'withdrawn' });
    expect((await opportunity('o13')).spots.confirmed).toBe(1);
    expect(await respondToOpportunity('o13', {}, NOW)).toMatchObject({ status: 'confirmed', id: 'pa16' });
  });

  it('promotes the first waitlisted registration into the freed spot', async () => {
    setCurrentUserId('u2');
    await withdrawFromOpportunity('o15', NOW);
    expect(store.participations.find((p) => p.id === 'pa23')?.status).toBe('confirmed');
    expect((await opportunity('o15')).status).toBe('waitlist');
  });

  it('reopens an automatically full jam, but not one the organizer marked full', async () => {
    setCurrentUserId('u2');
    await withdrawFromOpportunity('o17', NOW);
    expect((await opportunity('o17')).status).toBe('open');
  });

  it('refuses when there’s nothing to withdraw', async () => {
    await expect(withdrawFromOpportunity('o11', NOW)).rejects.toThrow('There’s nothing to withdraw');
  });
});

describe('setOpportunitySaved', () => {
  it('saves and unsaves, separately from taking part', async () => {
    expect(await setOpportunitySaved('o12', true)).toEqual({ saved: true });
    expect((await opportunity('o12')).savedByMe).toBe(true);
    expect(await setOpportunitySaved('o12', false)).toEqual({ saved: false });
    expect((await opportunity('o12')).savedByMe).toBe(false);
  });

  it('a failed save puts the store back', async () => {
    vi.spyOn(delayModule, 'simulateWrite').mockRejectedValue(new Error('offline'));
    await expect(setOpportunitySaved('o12', true)).rejects.toThrow('offline');
    expect((await opportunity('o12')).savedByMe).toBe(false);
  });
});

/** A stored opportunity by id; fails the test if it's missing. */
function stored(id: string) {
  const opportunity = store.opportunities.find((o) => o.id === id);
  if (!opportunity) throw new Error(`missing ${id}`);
  return opportunity;
}

describe('the organizer side', () => {
  it('refuses organizer actions to anyone else', async () => {
    await expect(getParticipants('o18')).rejects.toThrow('Only the organizer can manage this opportunity');
    await expect(setOpportunityStatus('o18', { status: 'cancelled' }, NOW)).rejects.toThrow('Only the organizer');
    await expect(setParticipationStatus('pa30', 'confirmed', NOW)).rejects.toThrow('Only the organizer');
    await expect(updateOpportunity('o18', toInput(stored('o18')), NOW)).rejects.toThrow(
      'Only the organizer',
    );
  });

  it('lists participants oldest first, and approves, declines and waitlists them', async () => {
    setCurrentUserId('u11');
    const people = await getParticipants('o18');
    expect(people.filter((p) => p.status === 'pending')).toHaveLength(5);
    expect(people[0]?.user.name).toBeTruthy();
    await setParticipationStatus('pa30', 'confirmed', NOW);
    await setParticipationStatus('pa31', 'confirmed', NOW);
    await setParticipationStatus('pa33', 'waitlisted', NOW);
    await setParticipationStatus('pa32', 'confirmed', NOW);
    // Three of three: full, so a fourth can't be confirmed.
    expect((await opportunity('o18')).status).toBe('full');
    await expect(setParticipationStatus('pa34', 'confirmed', NOW)).rejects.toThrow('Every spot is filled');
    await setParticipationStatus('pa32', 'declined', NOW);
    expect((await opportunity('o18')).status).toBe('open');
  });

  it('waitlisting a confirmed registration keeps it waiting, and promotes the next in line', async () => {
    // o15 (u7's workshop): 3 spots; pa20 (the oldest) confirmed, pa23 (Lena) waitlisted.
    setCurrentUserId('u7');
    const moved = await setParticipationStatus('pa20', 'waitlisted', NOW);
    expect(moved.status).toBe('waitlisted');
    expect(store.participations.find((p) => p.id === 'pa20')?.status).toBe('waitlisted');
    expect(store.participations.find((p) => p.id === 'pa23')?.status).toBe('confirmed');
  });

  it('counts the people a change notifies: participants and savers, once each', async () => {
    setCurrentUserId('u1');
    await respondToOpportunity('o11', {}, NOW);
    setCurrentUserId('u11');
    // Lena and Sofia (u3), the §14.9 scenario.
    expect(await countPeopleToNotify('o11')).toBe(2);
    // o18: five pending (the declined one doesn't count) plus a saver.
    expect(await countPeopleToNotify('o18')).toBe(6);
  });

  it('cancels with a reason, which is final', async () => {
    setCurrentUserId('u11');
    const cancelled = await setOpportunityStatus('o11', { status: 'cancelled', reason: ' Venue flooded ' }, NOW);
    expect(cancelled).toMatchObject({ status: 'cancelled', statusSource: 'organizer', statusNote: { reason: 'Venue flooded' } });
    await expect(setOpportunityStatus('o11', { status: 'open' }, NOW)).rejects.toThrow('final');
    setCurrentUserId('u1');
    await expect(respondToOpportunity('o11', {}, NOW)).rejects.toThrow('Cancelled');
  });

  it('postpones to a new date (keeping the length), or to be announced', async () => {
    setCurrentUserId('u11');
    const before = structuredClone(store.opportunities.find((o) => o.id === 'o11'));
    const startsAt = '2027-01-20T03:00:00.000Z';
    const moved = await setOpportunityStatus('o11', { status: 'postponed', startsAt }, NOW);
    expect(moved).toMatchObject({ status: 'postponed', startsAt, statusNote: { previousStartsAt: before?.startsAt } });
    expect(Date.parse(moved.endsAt ?? '') - Date.parse(startsAt)).toBe(Date.parse(before?.endsAt ?? '') - Date.parse(before?.startsAt ?? ''));
    const tba = await setOpportunityStatus('o11', { status: 'postponed' }, NOW);
    expect(tba.statusNote).toMatchObject({ dateTba: true, previousStartsAt: before?.startsAt });
    await expect(setOpportunityStatus('o11', { status: 'postponed', startsAt: '2026-12-01T00:00:00.000Z' }, NOW)).rejects.toThrow('future');
  });

  it('marks as full, then reopens to the automatic rules', async () => {
    setCurrentUserId('u11');
    expect(await setOpportunityStatus('o16', { status: 'full' }, NOW)).toMatchObject({ status: 'full', statusSource: 'organizer' });
    expect(await setOpportunityStatus('o16', { status: 'open' }, NOW)).toMatchObject({ status: 'open', statusSource: 'auto' });
  });

  it('records a new date as a postponement when there are participants', async () => {
    setCurrentUserId('u11');
    const current = store.opportunities.find((o) => o.id === 'o16');
    if (!current) throw new Error('o16');
    const input = toInput(current);
    const edited = await updateOpportunity('o16', { ...input, title: 'Online open mic: covers night (new date)', eventDate: '2027-01-15' }, NOW);
    expect(edited).toMatchObject({ status: 'postponed', statusNote: { previousStartsAt: current.startsAt }, title: 'Online open mic: covers night (new date)' });
    expect(edited.createdAt).toBe(current.createdAt);
  });

  it('edits without a postponement when only the text changes, and refuses a new type', async () => {
    setCurrentUserId('u11');
    const current = store.opportunities.find((o) => o.id === 'o18');
    if (!current) throw new Error('o18');
    const input = toInput(current);
    expect(await updateOpportunity('o18', { ...input, title: 'Horn section for a soul wedding band' }, NOW)).toMatchObject({ status: 'open' });
    await expect(updateOpportunity('o18', { ...input, type: 'collaboration', genres: ['soul'] } as unknown as typeof input, NOW)).rejects.toThrow(
      'The type can’t change',
    );
  });

  it('saves nothing when a manage action fails', async () => {
    setCurrentUserId('u11');
    const before = structuredClone(store.participations);
    vi.spyOn(delayModule, 'simulateWrite').mockRejectedValue(new Error('offline'));
    await expect(setParticipationStatus('pa30', 'confirmed', NOW)).rejects.toThrow('offline');
    await expect(setOpportunityStatus('o18', { status: 'cancelled' }, NOW)).rejects.toThrow('offline');
    expect(store.participations).toEqual(before);
    expect(store.opportunities.find((o) => o.id === 'o18')?.status).toBe('open');
  });
});
