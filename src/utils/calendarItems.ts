import type { CalendarItem, CalendarLabel, CalendarPeriod, OpportunityType } from '../types';
import { dayOf } from './calendarGrid';
import type { LocalDate } from './time';
import { addDaysToDate, formatTimeRange, utcToZonedParts } from './time';

/** My Calendar's labels, in the order of the filter chips, with what they read as (product §14). */
export const CALENDAR_LABELS: readonly { value: CalendarLabel; name: string }[] = [
  { value: 'going', name: 'Going' },
  { value: 'registered', name: 'Registered' },
  { value: 'applied', name: 'Applied' },
  { value: 'accepted', name: 'Accepted' },
  { value: 'waitlisted', name: 'Waitlisted' },
  { value: 'declined', name: 'Not selected' },
  { value: 'saved', name: 'Saved' },
];

export const labelName = (label: CalendarLabel): string => CALENDAR_LABELS.find((l) => l.value === label)?.name ?? label;

export const isCalendarLabel = (value: string): value is CalendarLabel => CALENDAR_LABELS.some((l) => l.value === value);

/** The day an item falls on in the viewer's zone, or null for "to be announced". */
export const itemDay = (item: CalendarItem, timeZone: string): LocalDate | null => (item.startsAt ? dayOf(item.startsAt, timeZone) : null);

/**
 * "8:00–11:00 PM", "10:00 PM–1:00 AM" (overnight), "8:00 PM", or "Due 11:59 PM" for a deadline, in the
 * viewer's zone. An end two or more days later, or `startOnly` (a month cell), shows only the start.
 */
export function itemTime(item: CalendarItem, timeZone: string, startOnly = false): string {
  if (!item.startsAt) return 'Date to be announced';
  const start = utcToZonedParts(item.startsAt, timeZone);
  if (item.kind === 'deadline') return `Due ${formatTimeRange(start.time)}`;
  if (startOnly) return formatTimeRange(start.time);
  const end = item.endsAt ? utcToZonedParts(item.endsAt, timeZone) : undefined;
  const showEnd = end !== undefined && (end.date === start.date || end.date === addDaysToDate(start.date, 1));
  return formatTimeRange(start.time, showEnd ? end.time : undefined);
}

export interface DayGroup {
  /** null: "Date to be announced". */
  day: LocalDate | null;
  items: CalendarItem[];
}

/** Items grouped by day in time order, "to be announced" last; Past (newest first) or Upcoming when asked. */
export function groupByDay(items: readonly CalendarItem[], timeZone: string, today: LocalDate, period?: CalendarPeriod): DayGroup[] {
  const groups = new Map<LocalDate | null, CalendarItem[]>();
  const sorted = [...items].sort((a, b) => (a.startsAt ?? '￿').localeCompare(b.startsAt ?? '￿') || a.title.localeCompare(b.title));
  for (const item of sorted) {
    const day = itemDay(item, timeZone);
    if (period === 'past' && (day === null || day >= today)) continue;
    if (period === 'upcoming' && day !== null && day < today) continue;
    groups.set(day, [...(groups.get(day) ?? []), item]);
  }
  const list = [...groups.entries()].map(([day, dayItems]) => ({ day, items: dayItems }));
  return period === 'past' ? list.reverse() : list;
}

/** The colour groups of the calendars' status legend (the past is its own, whatever the status). */
export type CalendarStatusKey = 'open' | 'waitlist' | 'full' | 'postponed' | 'cancelled' | 'past';

/** "Full" in each type's words: a show sells out, a replacement is found, a gig is filled. */
const FULL_BY_TYPE: Readonly<Record<OpportunityType, string>> = {
  event: 'Sold out',
  replacement: 'Replacement found',
  gig: 'Filled',
  collaboration: 'Filled',
  jam: 'Full',
};

/** A shape per status, so the month grid doesn't tell them apart by colour alone (WCAG 1.4.1). */
export const STATUS_SHAPES: Readonly<Record<CalendarStatusKey, string>> = {
  open: '●',
  waitlist: '◐',
  full: '■',
  postponed: '◆',
  cancelled: '✕',
  past: '○',
};

/** The legend, in order. */
export const STATUS_LEGEND: readonly { key: CalendarStatusKey; name: string }[] = [
  { key: 'open', name: 'Open' },
  { key: 'waitlist', name: 'Waitlist open' },
  { key: 'full', name: 'Sold out or filled' },
  { key: 'postponed', name: 'Postponed' },
  { key: 'cancelled', name: 'Cancelled' },
  { key: 'past', name: 'Past' },
];

/**
 * An item's colour group and its status in words. Cancelled and postponed keep theirs when past. An
 * event is past once the day it ends is over (an overnight show stays coloured); a deadline is past
 * from its very minute, so one at 9 AM reads "Closed" that afternoon.
 */
export function itemStatus(item: CalendarItem, timeZone: string, today: LocalDate, now: Date = new Date()): { key: CalendarStatusKey; name: string } {
  if (item.status === 'cancelled') return { key: 'cancelled', name: 'Cancelled' };
  if (item.status === 'postponed') return { key: 'postponed', name: 'Postponed' };
  if (item.startsAt !== null) {
    if (item.kind === 'deadline') {
      const day = dayOf(item.startsAt, timeZone);
      if (day < today || (day === today && Date.parse(item.startsAt) < now.getTime())) return { key: 'past', name: 'Closed' };
    } else if (dayOf(item.endsAt ?? item.startsAt, timeZone) < today) {
      return { key: 'past', name: 'Date passed' };
    }
  }
  if (item.status === 'full') return { key: 'full', name: FULL_BY_TYPE[item.type] };
  if (item.status === 'waitlist') return { key: 'waitlist', name: 'Waitlist open' };
  return { key: 'open', name: 'Open' };
}
