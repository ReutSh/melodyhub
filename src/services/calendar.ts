import type {
  CalendarItem,
  CalendarLabel,
  CalendarRange,
  IcsFile,
  Opportunity,
  OpportunityQuery,
  Participation,
  ParticipationKind,
} from '../types';
import { participationKindFor, scheduledStart } from '../utils/opportunity';
import { matchesQuery } from '../utils/opportunityQuery';
import { formatDate, viewerTimeZone } from '../utils/time';
import { delay } from './delay';
import { getCurrentUserId } from './session';
import { store } from './store';

/**
 * Calendars (specs/stage-1.md §14.6, §14.7; product §14): the items for the general calendar and
 * My Calendar, and .ics export. Reads only; "Remove from My Calendar" is in opportunities.ts.
 * Stage 2 keeps these signatures; the subscribable feed (getCalendarFeedUrl) comes then.
 */

export interface CalendarOptions {
  now?: Date;
  /** Where the viewer is, for the "Moved from …" date. */
  viewerZone?: string;
}

/** My Calendar's label for a participation (product §14), or undefined when it doesn't count. */
export function labelFor(kind: ParticipationKind, status: Participation['status']): CalendarLabel | undefined {
  if (status === 'waitlisted') return 'waitlisted';
  if (kind === 'application') {
    if (status === 'pending') return 'applied';
    if (status === 'confirmed') return 'accepted';
    if (status === 'declined') return 'declined';
    return undefined;
  }
  if (status === 'confirmed' || status === 'pending') return kind === 'rsvp' ? 'going' : 'registered';
  return undefined;
}

const DEADLINE_VERB: Record<ParticipationKind, string> = { application: 'Apply', registration: 'Register', rsvp: 'RSVP' };

/** The notice under an item: cancelled, moved, or waiting for a date. */
function noticeFor(opportunity: Opportunity, { now = new Date(), viewerZone = viewerTimeZone() }: CalendarOptions): string | undefined {
  const note = opportunity.statusNote;
  if (opportunity.status === 'cancelled') return `Cancelled by the organizer${note?.reason ? `: ${note.reason}` : ''}`;
  if (opportunity.status !== 'postponed') return undefined;
  if (note?.dateTba) return `Postponed: new date to be announced${note.reason ? `. ${note.reason}` : ''}`;
  return note?.previousStartsAt ? `Moved from ${formatDate(note.previousStartsAt, viewerZone, now)}` : undefined;
}

/**
 * An opportunity's items: when it happens (if it has a date, or is waiting for one), and its deadline.
 * Undated collaborations have only their deadline.
 */
function itemsOf(opportunity: Opportunity, options: CalendarOptions, { start = true, deadline = true } = {}): CalendarItem[] {
  const base = {
    opportunityId: opportunity.id,
    type: opportunity.type,
    status: opportunity.status,
    href: `/opportunities/${opportunity.id}`,
  };
  const notice = noticeFor(opportunity, options);
  const items: CalendarItem[] = [];
  const startsAt = scheduledStart(opportunity);
  const tba = opportunity.status === 'postponed' && opportunity.statusNote?.dateTba === true;
  if (start && (startsAt || tba)) {
    items.push({
      ...base,
      id: opportunity.id,
      kind: 'start',
      title: opportunity.title,
      startsAt: startsAt ?? null,
      ...(startsAt && opportunity.endsAt ? { endsAt: opportunity.endsAt } : {}),
      ...(notice ? { notice } : {}),
    });
  }
  if (deadline && opportunity.deadline) {
    items.push({
      ...base,
      id: `${opportunity.id}-deadline`,
      kind: 'deadline',
      title: `Deadline: ${DEADLINE_VERB[participationKindFor(opportunity)]} for ${opportunity.title}`,
      startsAt: opportunity.deadline,
      ...(opportunity.status === 'cancelled' && notice ? { notice } : {}),
    });
  }
  return items;
}

/** Dated items within the range (`to` exclusive); "to be announced" ones always. */
const inRange = (item: CalendarItem, range: Partial<CalendarRange>): boolean =>
  item.startsAt === null || ((!range.from || item.startsAt >= range.from) && (!range.to || item.startsAt < range.to));

/** Time order, "to be announced" last. */
const byStart = (a: CalendarItem, b: CalendarItem): number => {
  if (a.startsAt === b.startsAt) return a.title.localeCompare(b.title);
  if (a.startsAt === null) return 1;
  if (b.startsAt === null) return -1;
  return a.startsAt.localeCompare(b.startsAt);
};

/**
 * The general calendar (product §14): every opportunity with a date, and every deadline, in the
 * range, filtered like the hub. Past ones are included: the range decides.
 */
export async function getCalendarItems(range: CalendarRange, query: OpportunityQuery = {}, options: CalendarOptions = {}): Promise<CalendarItem[]> {
  await delay();
  const { now = new Date(), viewerZone = viewerTimeZone() } = options;
  return store.opportunities
    .filter((o) => matchesQuery(o, { ...query, past: true }, { now, viewerZone }))
    .flatMap((o) => itemsOf(o, options))
    .filter((item) => inRange(item, range))
    .sort(byStart)
    .map((item) => structuredClone(item));
}

/** My latest participation that still counts (not withdrawn). */
const myParticipation = (opportunityId: string, me: string): Participation | undefined =>
  store.participations.find((p) => p.opportunityId === opportunityId && p.userId === me && p.status !== 'withdrawn');

/** What's on My Calendar, labelled, with the deadlines of what I saved but haven't responded to. */
function myEntries(options: CalendarOptions): { item: CalendarItem; saved: boolean }[] {
  const me = getCurrentUserId();
  return store.opportunities.flatMap((o) => {
    const mine = myParticipation(o.id, me);
    const saved = store.savedItems.some((s) => s.opportunityId === o.id && s.userId === me);
    const label = (mine && labelFor(mine.kind, mine.status)) ?? (saved ? 'saved' : undefined);
    if (!label) return [];
    return itemsOf(o, options, { deadline: saved && !mine }).map((item) => ({ item: { ...item, label }, saved }));
  });
}

export interface MyCalendarFilter extends Partial<CalendarRange> {
  /** Any of these labels; "saved" matches everything I saved, whatever its label (product §14). */
  labels?: CalendarLabel[];
}

/** My Calendar (product §14): only what I applied to, registered or RSVPed for, or saved. */
export async function getMyCalendarItems(filter: MyCalendarFilter = {}, options: CalendarOptions = {}): Promise<CalendarItem[]> {
  await delay();
  const { labels } = filter;
  const wanted = ({ item, saved }: { item: CalendarItem; saved: boolean }) =>
    !labels?.length || (item.label !== undefined && labels.includes(item.label)) || (labels.includes('saved') && saved);
  return myEntries(options)
    .filter((entry) => inRange(entry.item, filter) && wanted(entry))
    .map((entry) => entry.item)
    .sort(byStart)
    .map((item) => structuredClone(item));
}

// ---------------------------------------------------------------------------------------------
// .ics export (product §14.1)
// ---------------------------------------------------------------------------------------------

export interface ExportOptions {
  /** The app's address, for the link back to each opportunity ("https://…"). */
  baseUrl: string;
  now?: Date;
}

/** "Late-night jazz showcase" → "late-night-jazz-showcase". */
export const slugify = (text: string): string =>
  text
    .toLocaleLowerCase('en')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '') || 'opportunity';

/**
 * An .ics file (product §14.1): `{ opportunityId }` for one opportunity (its date and its deadline),
 * or 'mine' for everything on My Calendar.
 */
export async function exportIcs(target: { opportunityId: string } | 'mine', options: ExportOptions): Promise<IcsFile> {
  // The writer (ical-generator and the zone definitions) loads only when someone exports.
  const [{ buildIcs }] = await Promise.all([import('./icsWriter'), delay()]);
  const calendarOptions = { now: options.now };
  if (target === 'mine') {
    return { filename: 'melodyhub-my-calendar.ics', content: buildIcs(myEntries(calendarOptions).map((entry) => entry.item), 'MelodyHub: My Calendar', options) };
  }
  const opportunity = store.opportunities.find((o) => o.id === target.opportunityId);
  if (!opportunity) throw new Error(`Opportunity ${target.opportunityId} doesn’t exist`);
  const me = getCurrentUserId();
  const mine = myParticipation(opportunity.id, me);
  const label = mine ? labelFor(mine.kind, mine.status) : undefined;
  const items = itemsOf(opportunity, calendarOptions).map((item) => ({ ...item, ...(label ? { label } : {}) }));
  return { filename: `melodyhub-${slugify(opportunity.title)}.ics`, content: buildIcs(items, `MelodyHub: ${opportunity.title}`, options) };
}
