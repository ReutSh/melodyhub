import type { CalendarItem, CalendarLabel, CalendarPeriod } from '../types';
import { dayOf } from './calendarGrid';
import type { LocalDate } from './time';
import { formatTimeRange, utcToZonedParts } from './time';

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
 * "8:00–11:00 PM", "8:00 PM", or "Due 11:59 PM" for a deadline, in the viewer's zone. An end on a
 * later day (an overnight show), or `startOnly` (a month cell), shows only the start.
 */
export function itemTime(item: CalendarItem, timeZone: string, startOnly = false): string {
  if (!item.startsAt) return 'Date to be announced';
  const start = utcToZonedParts(item.startsAt, timeZone);
  if (item.kind === 'deadline') return `Due ${formatTimeRange(start.time)}`;
  if (startOnly) return formatTimeRange(start.time);
  const end = item.endsAt ? utcToZonedParts(item.endsAt, timeZone) : undefined;
  return formatTimeRange(start.time, end?.date === start.date ? end.time : undefined);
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
