import { afterEach, describe, expect, it } from 'vitest';
import { MOCK_NOW } from '../test/demo';
import { exportIcs, getCalendarItems, getMyCalendarItems, labelFor, slugify } from './calendar';
import { removeFromMyCalendar, setOpportunitySaved, setOpportunityStatus, withdrawFromOpportunity } from './opportunities';
import { vtimezone } from './icsZones';
import { setCurrentUserId } from './session';
import { resetStore, store } from './store';

const OPTIONS = { now: MOCK_NOW, viewerZone: 'America/New_York' };
const ALL = { from: '2026-10-01T00:00:00.000Z', to: '2027-04-01T00:00:00.000Z' };
const EXPORT = { baseUrl: 'https://melodyhub.example/', now: MOCK_NOW };

afterEach(() => {
  resetStore();
});

/** The lines of one VEVENT, found by its UID. */
function vevent(ics: string, uid: string): string[] {
  const events = ics.split('BEGIN:VEVENT').slice(1).map((block) => block.split('END:VEVENT')[0]?.split('\r\n').filter(Boolean) ?? []);
  const found = events.find((lines) => lines.includes(`UID:${uid}`));
  if (!found) throw new Error(`no VEVENT ${uid}`);
  return found;
}

describe('labelFor (product §14)', () => {
  it('maps each kind and status to one label', () => {
    expect(labelFor('application', 'pending')).toBe('applied');
    expect(labelFor('application', 'confirmed')).toBe('accepted');
    expect(labelFor('application', 'declined')).toBe('declined');
    expect(labelFor('registration', 'confirmed')).toBe('registered');
    expect(labelFor('rsvp', 'confirmed')).toBe('going');
    expect(labelFor('rsvp', 'waitlisted')).toBe('waitlisted');
    expect(labelFor('application', 'waitlisted')).toBe('waitlisted');
    expect(labelFor('registration', 'withdrawn')).toBeUndefined();
  });
});

describe('getCalendarItems (the general calendar)', () => {
  it('lists dated opportunities and every deadline in the range, in time order, with "to be announced" last', async () => {
    const items = await getCalendarItems(ALL, {}, OPTIONS);
    const dated = items.filter((i) => i.startsAt !== null).map((i) => i.startsAt ?? '');
    expect(dated).toEqual([...dated].sort());
    // o20 is postponed with no date yet.
    expect(items.at(-1)).toMatchObject({ opportunityId: 'o20', startsAt: null });
    expect(items.at(-1)?.notice).toMatch(/^Postponed: new date to be announced/);
    // o3, an undated collaboration, has only its deadline.
    expect(items.filter((i) => i.opportunityId === 'o3').map((i) => i.kind)).toEqual(['deadline']);
    expect(items.find((i) => i.id === 'o12-deadline')?.title).toBe('Deadline: Register for Home recording workshop: vocals');
    expect(items.every((i) => i.href === `/opportunities/${i.opportunityId}`)).toBe(true);
  });

  it('keeps to the range (to is exclusive) and the hub’s filters', async () => {
    const o11 = store.opportunities.find((o) => o.id === 'o11');
    if (!o11?.startsAt) throw new Error('o11 has no date');
    const exact = await getCalendarItems({ from: o11.startsAt, to: new Date(Date.parse(o11.startsAt) + 1).toISOString() }, {}, OPTIONS);
    expect(exact.filter((i) => i.startsAt !== null).map((i) => i.id)).toEqual(['o11']);
    const shows = await getCalendarItems(ALL, { types: ['show'] }, OPTIONS);
    expect(new Set(shows.map((i) => i.type))).toEqual(new Set(['event']));
    expect(shows.some((i) => i.opportunityId === 'o12')).toBe(false);
  });

  it('shows cancelled and moved items with their notices; past ones are included', async () => {
    const items = await getCalendarItems(ALL, {}, OPTIONS);
    expect(items.find((i) => i.id === 'o14')).toMatchObject({ status: 'cancelled', notice: 'Cancelled by the organizer: The rooftop permit fell through' });
    expect(items.find((i) => i.id === 'o19')?.notice).toMatch(/^Moved from \w{3}, \w{3} \d+$/);
    expect(items.some((i) => i.id === 'o22')).toBe(true);
  });
});

describe('getMyCalendarItems (My Calendar)', () => {
  it('labels what I responded to or saved, and shows deadlines only for what I saved but didn’t respond to', async () => {
    const items = await getMyCalendarItems({}, OPTIONS);
    const label = (id: string) => items.find((i) => i.id === id)?.label;
    expect(label('o13')).toBe('registered');
    expect(label('o14')).toBe('going');
    expect(label('o15')).toBe('waitlisted');
    expect(label('o18')).toBe('declined');
    expect(label('o19')).toBe('going');
    expect(label('o9')).toBe('saved');
    expect(label('o21')).toBe('saved');
    expect(items.some((i) => i.id === 'o9-deadline')).toBe(true);
    expect(items.some((i) => i.id === 'o18-deadline')).toBe(false);
    // Not mine: Marisol's showcase, which Lena hasn't responded to or saved.
    expect(items.some((i) => i.opportunityId === 'o11')).toBe(false);
  });

  it('filters by label; "saved" also matches things I saved and responded to', async () => {
    const going = await getMyCalendarItems({ labels: ['going'] }, OPTIONS);
    expect(new Set(going.map((i) => i.opportunityId))).toEqual(new Set(['o14', 'o19', 'o22']));
    const saved = await getMyCalendarItems({ labels: ['saved'] }, OPTIONS);
    // o19 is going and saved.
    expect(new Set(saved.map((i) => i.opportunityId))).toEqual(new Set(['o2', 'o9', 'o19', 'o21']));
  });

  it('drops what I left and didn’t save; Remove from My Calendar does both', async () => {
    await withdrawFromOpportunity('o13', MOCK_NOW);
    expect((await getMyCalendarItems({}, OPTIONS)).some((i) => i.opportunityId === 'o13')).toBe(false);

    setCurrentUserId('u11');
    await setOpportunityStatus('o19', { status: 'cancelled', reason: 'Storm' }, MOCK_NOW);
    setCurrentUserId('u1');
    expect((await getMyCalendarItems({}, OPTIONS)).find((i) => i.id === 'o19')?.notice).toBe('Cancelled by the organizer: Storm');
    await removeFromMyCalendar('o19', MOCK_NOW);
    expect((await getMyCalendarItems({}, OPTIONS)).some((i) => i.opportunityId === 'o19')).toBe(false);
    expect(store.savedItems.some((s) => s.opportunityId === 'o19' && s.userId === 'u1')).toBe(false);
  });

  it('adds a newly saved one, with its deadline', async () => {
    await setOpportunitySaved('o12', true);
    const items = await getMyCalendarItems({}, OPTIONS);
    expect(items.filter((i) => i.opportunityId === 'o12').map((i) => [i.id, i.label])).toEqual([
      ['o12-deadline', 'saved'],
      ['o12', 'saved'],
    ]);
  });
});

describe('exportIcs (product §14.1)', () => {
  it('one opportunity: its date and its deadline, with stable UIDs, the zone, a VTIMEZONE and a link back', async () => {
    const file = await exportIcs({ opportunityId: 'o12' }, EXPORT);
    expect(file.filename).toBe('melodyhub-home-recording-workshop-vocals.ics');
    const zone = store.opportunities.find((o) => o.id === 'o12')?.timeZone ?? '';
    const start = vevent(file.content, 'o12@melodyhub');
    expect(start).toContain('STATUS:CONFIRMED');
    expect(start.some((l) => l.startsWith(`DTSTART;TZID=${zone}:`))).toBe(true);
    expect(start.join('\n')).toContain('URL;VALUE=URI:https://melodyhub.example/opportunities/o12');
    expect(vevent(file.content, 'o12-deadline@melodyhub').some((l) => l.startsWith('SUMMARY:Deadline: Register for'))).toBe(true);
    // RFC 5545: every TZID needs its VTIMEZONE.
    expect(file.content).toContain(`BEGIN:VTIMEZONE\r\nTZID:${zone}`);
    expect((await exportIcs({ opportunityId: 'o12' }, EXPORT)).content).toBe(file.content);
  });

  it('writes the time where it happens, whatever the clock of the machine', async () => {
    // o11: a show in New York at 10 PM local.
    const o11 = store.opportunities.find((o) => o.id === 'o11');
    const file = await exportIcs({ opportunityId: 'o11' }, EXPORT);
    const line = vevent(file.content, 'o11@melodyhub').find((l) => l.startsWith('DTSTART'));
    expect(o11?.timeZone).toBe('America/New_York');
    expect(line).toMatch(/^DTSTART;TZID=America\/New_York:\d{8}T220000$/);
  });

  it('my calendar: everything on it, cancelled as CANCELLED, waitlisted as TENTATIVE, nothing "to be announced"', async () => {
    const file = await exportIcs('mine', EXPORT);
    expect(file.filename).toBe('melodyhub-my-calendar.ics');
    expect(vevent(file.content, 'o14@melodyhub')).toEqual(expect.arrayContaining(['STATUS:CANCELLED', 'SUMMARY:Cancelled: Rooftop sunset set']));
    expect(vevent(file.content, 'o15@melodyhub')).toContain('STATUS:TENTATIVE');
    expect(vevent(file.content, 'o9-deadline@melodyhub')).toContain('STATUS:CONFIRMED');
    expect(file.content).not.toContain('UID:o11@melodyhub');
    const zones = [...file.content.matchAll(/DTSTART;TZID=([^:]+):/g)].map((m) => m[1]);
    for (const zone of new Set(zones)) expect(file.content).toContain(`BEGIN:VTIMEZONE\r\nTZID:${zone ?? ''}`);
  });

  it('a later change raises the SEQUENCE, so calendar apps replace their copy', async () => {
    const before = vevent((await exportIcs({ opportunityId: 'o11' }, EXPORT)).content, 'o11@melodyhub');
    setCurrentUserId('u11');
    await setOpportunityStatus('o11', { status: 'cancelled' }, new Date(MOCK_NOW.getTime() + 60_000));
    const after = vevent((await exportIcs({ opportunityId: 'o11' }, EXPORT)).content, 'o11@melodyhub');
    const sequence = (lines: string[]) => Number(lines.find((l) => l.startsWith('SEQUENCE:'))?.slice(9));
    expect(sequence(after)).toBeGreaterThan(sequence(before));
    expect(after).toContain('STATUS:CANCELLED');
  });

  it('slugify makes safe file names', () => {
    expect(slugify('Twelve horn players, eight strings & one bass!')).toBe('twelve-horn-players-eight-strings-one-bass');
    expect(slugify('Café Müller')).toBe('cafe-muller');
    expect(slugify('!!!')).toBe('opportunity');
  });

  it('a zone with no definition (a legacy alias) is written in UTC, so no app misreads it', async () => {
    const o11 = store.opportunities.find((o) => o.id === 'o11');
    if (!o11) throw new Error('no o11');
    o11.timeZone = 'America/Buenos_Aires';
    const file = await exportIcs({ opportunityId: 'o11' }, EXPORT);
    expect(file.content).not.toContain('TZID');
    expect(file.content).toMatch(/DTSTART:\d{8}T\d{6}Z/);
    expect(vtimezone('America/New_York')).toMatch(/^BEGIN:VTIMEZONE[\s\S]*TZID:America\/New_York[\s\S]*END:VTIMEZONE\s*$/);
    expect(vtimezone('America/Buenos_Aires')).toBeNull();
  });

  it('leaves out what I wasn’t selected for, and bumps SEQUENCE when my response changes', async () => {
    const mine = await exportIcs('mine', EXPORT);
    expect(mine.content).not.toContain('UID:o18@melodyhub'); // declined
    // SEQUENCE follows UID in each event.
    const sequence = (content: string) => Number(/UID:o15@melodyhub\r\nSEQUENCE:(\d+)/.exec(content)?.[1]);
    const before = sequence((await exportIcs({ opportunityId: 'o15' }, EXPORT)).content);
    const waiting = store.participations.find((p) => p.opportunityId === 'o15' && p.userId === 'u1');
    if (!waiting) throw new Error('no o15 participation');
    waiting.status = 'confirmed';
    waiting.updatedAt = new Date(Date.parse(waiting.updatedAt) + 60_000).toISOString();
    const after = (await exportIcs({ opportunityId: 'o15' }, EXPORT)).content;
    expect(after).toContain('STATUS:CONFIRMED');
    expect(sequence(after)).toBeGreaterThan(before);
  });
});
