import { afterEach, describe, expect, it, vi } from 'vitest';
import { deferred } from '../test/deferred';
import { toInput } from '../test/demo';
import { opportunitiesOf, postsOf } from '../test/feed';
import type { OpportunityInput } from '../types';
import { OpportunityValidationError, validateOpportunityInput } from '../utils/opportunityValidation';
import * as delayModule from './delay';
import { createOpportunity, DEFAULT_USER_ID, getFeed, getOpportunities, getOpportunityById, setOpportunityInterest } from '.';
import { utcToZonedParts } from '../utils/time';
import { resetStore, store } from './store';

const TODAY = new Date('2027-01-01T12:00:00.000Z');

const validGig: OpportunityInput = {
  type: 'gig',
  title: '  Guitarist for a wedding  ',
  description: 'Three sets of pop covers; charts sent a week ahead.',
  eventDate: '2027-01-20',
  startTime: '17:00',
  timeZone: 'Asia/Jerusalem',
  location: 'Haifa',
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

describe('mock opportunities', () => {
  it('cover every type at least twice, with the edge cases §8.2 asks for', () => {
    const count = (type: string) => store.opportunities.filter((o) => o.type === type).length;
    expect(store.opportunities.length).toBeGreaterThanOrEqual(8);
    for (const type of ['gig', 'collaboration', 'jam', 'replacement']) expect(count(type), type).toBeGreaterThanOrEqual(2);

    const gigs = store.opportunities.filter((o) => o.type === 'gig');
    expect(gigs.some((o) => o.compensation.paid)).toBe(true);
    expect(gigs.some((o) => !o.compensation.paid)).toBe(true);
    expect(store.opportunities.some((o) => o.type === 'collaboration' && o.location === 'Remote')).toBe(true);
    expect(store.opportunities.some((o) => o.type === 'jam' && o.participationFee !== undefined)).toBe(true);
    expect(store.opportunities.some((o) => o.type === 'replacement' && o.originalGigDetails.length > 200)).toBe(true);
    expect(store.opportunities.some((o) => o.title.length > 80 && o.description.length > 500)).toBe(true);
  });

  it('are all valid, with unique ids, real authors and events in Jan–Mar 2027', () => {
    expect(new Set(store.opportunities.map((o) => o.id)).size).toBe(store.opportunities.length);
    for (const o of store.opportunities) {
      expect(validateOpportunityInput(toInput(o), new Date('2026-12-01T12:00:00.000Z')), o.id).toEqual({});
      expect(store.users.some((user) => user.id === o.authorId), o.id).toBe(true);
      const date = o.startsAt && o.timeZone ? utcToZonedParts(o.startsAt, o.timeZone).date : undefined;
      if (date) expect(date >= '2027-01-01' && date <= '2027-03-31', o.id).toBe(true);
      if (o.type === 'replacement') expect(o.roles).toEqual([o.replacedRole]);
    }
  });

  it('every response points at a real opportunity, and no author responds to their own', () => {
    for (const interest of store.opportunityInterests) {
      const target = store.opportunities.find((o) => o.id === interest.opportunityId);
      expect(target, interest.id).toBeDefined();
      expect(target?.authorId, interest.id).not.toBe(interest.userId);
    }
  });
});

describe('read services', () => {
  it('getOpportunities returns every opportunity newest first, with author and responses', async () => {
    const list = await getOpportunities();
    expect(list).toHaveLength(store.opportunities.length);
    const times = list.map((o) => Date.parse(o.createdAt));
    expect(times).toEqual([...times].sort((a, b) => b - a));
    expect(list.find((o) => o.id === 'o5')).toMatchObject({ author: { id: 'u4' }, interestedCount: 3, interestedByCurrentUser: true });
    expect(list.find((o) => o.id === 'o1')).toMatchObject({ author: { id: 'u1' }, interestedCount: 2, interestedByCurrentUser: false });
  });

  it('getOpportunityById returns null for an unknown id', async () => {
    await expect(getOpportunityById('nope')).resolves.toBeNull();
  });

  it('returns deep copies, so callers cannot change the store', async () => {
    const first = await opportunity('o1');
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
      interestedCount: 0,
      interestedByCurrentUser: false,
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

describe('setOpportunityInterest', () => {
  // o3 is by u2: Lena (the current user) hasn't responded; 1 response from u3.
  it('adds and removes the current user’s response, idempotently', async () => {
    await expect(setOpportunityInterest('o3', true)).resolves.toEqual({ interested: true, count: 2 });
    await expect(setOpportunityInterest('o3', true)).resolves.toEqual({ interested: true, count: 2 });
    expect(await opportunity('o3')).toMatchObject({ interestedByCurrentUser: true, interestedCount: 2 });
    await expect(setOpportunityInterest('o3', false)).resolves.toEqual({ interested: false, count: 1 });
    await expect(setOpportunityInterest('o3', false)).resolves.toEqual({ interested: false, count: 1 });
  });

  it('removing a response keeps everyone else’s', async () => {
    await expect(setOpportunityInterest('o5', false)).resolves.toEqual({ interested: false, count: 2 });
  });

  it('applies at once, so a screen opened mid-save sees it', async () => {
    let finish: () => void = () => undefined;
    vi.spyOn(delayModule, 'simulateWrite').mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const saving = setOpportunityInterest('o2', true);
    expect((await opportunity('o2')).interestedByCurrentUser).toBe(true);
    finish();
    await saving;
  });

  it('a failed save puts the store back', async () => {
    vi.spyOn(delayModule, 'simulateWrite').mockRejectedValue(new Error('offline'));
    await expect(setOpportunityInterest('o2', true)).rejects.toThrow('offline');
    expect(await opportunity('o2')).toMatchObject({ interestedByCurrentUser: false, interestedCount: 0 });
    await expect(setOpportunityInterest('o5', false)).rejects.toThrow('offline');
    expect(await opportunity('o5')).toMatchObject({ interestedByCurrentUser: true, interestedCount: 3 });
  });

  it('overlapping saves: a failed older save doesn’t undo a newer one', async () => {
    const first = deferred<undefined>();
    const second = deferred<undefined>();
    vi.spyOn(delayModule, 'simulateWrite').mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const a = setOpportunityInterest('o2', true);
    const b = setOpportunityInterest('o2', true);
    first.reject(new Error('offline'));
    await expect(a).rejects.toThrow('offline');
    expect((await opportunity('o2')).interestedByCurrentUser).toBe(true); // b is still saving
    second.resolve(undefined);
    await expect(b).resolves.toEqual({ interested: true, count: 1 });
    expect((await opportunity('o2')).interestedByCurrentUser).toBe(true);
  });

  it('overlapping saves that both fail end at the last confirmed state', async () => {
    const first = deferred<undefined>();
    const second = deferred<undefined>();
    vi.spyOn(delayModule, 'simulateWrite').mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const a = setOpportunityInterest('o2', true); // was not interested
    const b = setOpportunityInterest('o2', false);
    first.reject(new Error('offline'));
    second.reject(new Error('offline'));
    await expect(a).rejects.toThrow('offline');
    await expect(b).rejects.toThrow('offline');
    expect(await opportunity('o2')).toMatchObject({ interestedByCurrentUser: false, interestedCount: 0 });
  });

  it('a failed newer save rolls back to what the older one confirmed', async () => {
    const first = deferred<undefined>();
    const second = deferred<undefined>();
    vi.spyOn(delayModule, 'simulateWrite').mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const a = setOpportunityInterest('o2', true);
    const b = setOpportunityInterest('o2', false);
    first.resolve(undefined);
    await a;
    second.reject(new Error('offline'));
    await expect(b).rejects.toThrow('offline');
    expect(await opportunity('o2')).toMatchObject({ interestedByCurrentUser: true, interestedCount: 1 });
  });

  it('rejects responding to your own opportunity, or to one that doesn’t exist', async () => {
    await expect(setOpportunityInterest('o1', true)).rejects.toThrow(/your own/);
    expect((await opportunity('o1')).interestedCount).toBe(2);
    await expect(setOpportunityInterest('nope', true)).rejects.toThrow(/doesn’t exist/);
  });
});
