import { addDays, addMonths, endOfMonth, endOfWeek, format, isValid, parse, startOfMonth, startOfWeek } from 'date-fns';
import type { CalendarView } from '../types';
import type { LocalDate } from './time';
import { utcToZonedParts, zonedToUtc } from './time';

/**
 * The calendar's date maths (specs/stage-1.md §14.6), on plain local days ('YYYY-MM-DD').
 * date-fns works on Dates made at local midnight, which is safe for whole days; nothing here knows
 * a time zone except the two conversions at the bottom. Kept apart so it can move to Temporal later.
 */

/** Weeks start on Sunday, as in the US. */
const WEEK_STARTS_ON = 0;

const toDate = (day: LocalDate): Date => parse(day, 'yyyy-MM-dd', new Date(2000, 0, 1));
const toDay = (date: Date): LocalDate => format(date, 'yyyy-MM-dd');

/** True for a real 'YYYY-MM-DD'. */
export function isLocalDate(value: string | null | undefined): value is LocalDate {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && isValid(toDate(value)) && toDay(toDate(value)) === value;
}

export function shiftDays(day: LocalDate, days: number): LocalDate {
  return toDay(addDays(toDate(day), days));
}

export function shiftMonths(day: LocalDate, months: number): LocalDate {
  return toDay(addMonths(toDate(day), months));
}

export function startOfWeekDay(day: LocalDate): LocalDate {
  return toDay(startOfWeek(toDate(day), { weekStartsOn: WEEK_STARTS_ON }));
}

export function endOfWeekDay(day: LocalDate): LocalDate {
  return toDay(endOfWeek(toDate(day), { weekStartsOn: WEEK_STARTS_ON }));
}

/** The seven days of the week holding `day`. */
export function weekDays(day: LocalDate): LocalDate[] {
  const first = startOfWeekDay(day);
  return Array.from({ length: 7 }, (_, i) => shiftDays(first, i));
}

/** The month holding `day`, as whole weeks (4 to 6), padded with days of the months around it. */
export function monthWeeks(day: LocalDate): LocalDate[][] {
  const first = startOfWeekDay(toDay(startOfMonth(toDate(day))));
  const last = endOfWeekDay(toDay(endOfMonth(toDate(day))));
  const weeks: LocalDate[][] = [];
  for (let start = first; start <= last; start = shiftDays(start, 7)) weeks.push(weekDays(start));
  return weeks;
}

/** True when both days are in the same month. */
export const sameMonth = (a: LocalDate, b: LocalDate): boolean => a.slice(0, 7) === b.slice(0, 7);

/** The previous or next period: a month for month and agenda, a week for week. */
export function shiftPeriod(day: LocalDate, view: CalendarView, step: 1 | -1): LocalDate {
  return view === 'week' ? shiftDays(day, 7 * step) : shiftMonths(day, step);
}

/** The first and last day a view shows. Agenda shows the month, like month. */
export function visibleDays(day: LocalDate, view: CalendarView): { first: LocalDate; last: LocalDate } {
  if (view === 'week') return { first: startOfWeekDay(day), last: endOfWeekDay(day) };
  if (view === 'agenda') return { first: toDay(startOfMonth(toDate(day))), last: toDay(endOfMonth(toDate(day))) };
  const weeks = monthWeeks(day);
  return { first: weeks[0]?.[0] ?? day, last: weeks.at(-1)?.[6] ?? day };
}

/** "January 2027" (month, agenda), or "Jan 10 – 16, 2027" (week). */
export function periodTitle(day: LocalDate, view: CalendarView): string {
  if (view !== 'week') return format(toDate(day), 'MMMM yyyy');
  const first = toDate(startOfWeekDay(day));
  const last = toDate(endOfWeekDay(day));
  if (first.getFullYear() !== last.getFullYear()) return `${format(first, 'MMM d, yyyy')} – ${format(last, 'MMM d, yyyy')}`;
  if (first.getMonth() !== last.getMonth()) return `${format(first, 'MMM d')} – ${format(last, 'MMM d, yyyy')}`;
  return `${format(first, 'MMM d')} – ${format(last, 'd, yyyy')}`;
}

/** "Today", "Tomorrow", "Yesterday", or "Sat, Jan 9" (with the year when it isn't this year's). */
export function dayHeading(day: LocalDate, today: LocalDate): string {
  if (day === today) return 'Today';
  if (day === shiftDays(today, 1)) return 'Tomorrow';
  if (day === shiftDays(today, -1)) return 'Yesterday';
  return format(toDate(day), day.slice(0, 4) === today.slice(0, 4) ? 'EEE, MMM d' : 'EEE, MMM d, yyyy');
}

/** "Saturday, January 9, 2027": a day's full name, for screen readers. */
export const fullDayName = (day: LocalDate): string => format(toDate(day), 'EEEE, MMMM d, yyyy');

/** Short weekday names, in the grid's order. */
export const WEEKDAY_NAMES: readonly { short: string; long: string }[] = weekDays('2027-01-03').map((day) => ({
  short: format(toDate(day), 'EEE'),
  long: format(toDate(day), 'EEEE'),
}));

/** The day an instant falls on, in a zone. */
export const dayOf = (iso: string, timeZone: string): LocalDate => utcToZonedParts(iso, timeZone).date;

/** The instants a range of days covers in a zone: from the first's midnight to the day after the last's. */
export function daysToRange(first: LocalDate, last: LocalDate, timeZone: string): { from: string; to: string } {
  return { from: zonedToUtc(first, '00:00', timeZone), to: zonedToUtc(shiftDays(last, 1), '00:00', timeZone) };
}
