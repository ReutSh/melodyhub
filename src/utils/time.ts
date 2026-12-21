import { TZDate } from '@date-fns/tz';

/**
 * Time zones and dates (specs/product.md §16, specs/stage-1.md §14.2).
 * Instants are stored as UTC ISO strings. Each dated opportunity also stores the IANA zone where it
 * happens. Screens show the viewer's local time. Everything here is pure: "now" and zones are passed in.
 */

/** A local calendar date, 'YYYY-MM-DD'. */
export type LocalDate = string;
/** A local wall-clock time, 'HH:mm' (24-hour). */
export type LocalTime = string;

/** The browser's IANA time zone, e.g. 'Europe/Berlin'. Falls back to UTC if the browser doesn't say. */
export function viewerTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

/** Whether `zone` is an IANA time zone this browser knows. */
export function isValidTimeZone(zone: string): boolean {
  if (!zone) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/** A 'YYYY-MM-DD' string as [year, month (1–12), day], or undefined if it isn't a real calendar date. */
export function parseDateParts(value: string): [number, number, number] | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return undefined;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  // Rejects dates like 2027-02-30, which Date silently rolls over.
  const check = new Date(Date.UTC(year, month - 1, day));
  return check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day
    ? [year, month, day]
    : undefined;
}

/** Minutes after midnight for 'HH:mm' (24-hour), or undefined if invalid. */
export function parseTime(value: string): number | undefined {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : undefined;
}

/**
 * The UTC instant of a wall-clock date and time in a zone, as an ISO string.
 * A time skipped by a daylight-saving change (02:30 on the spring-forward night) moves forward by the
 * size of the gap, as calendar apps do. Throws on an invalid date, time or zone.
 */
export function zonedToUtc(date: LocalDate, time: LocalTime, timeZone: string): string {
  const parts = parseDateParts(date);
  const minutes = parseTime(time);
  if (!parts || minutes === undefined || !isValidTimeZone(timeZone)) {
    throw new RangeError(`Invalid zoned time: ${date} ${time} ${timeZone}`);
  }
  const [year, month, day] = parts;
  const zoned = new TZDate(year, month - 1, day, Math.floor(minutes / 60), minutes % 60, timeZone);
  return new Date(zoned.getTime()).toISOString();
}

/** The local date and time of a UTC instant in a zone. */
export function utcToZonedParts(iso: string, timeZone: string): { date: LocalDate; time: LocalTime } {
  const zoned = new TZDate(iso, timeZone);
  const pad = (value: number) => String(value).padStart(2, '0');
  return {
    date: `${String(zoned.getFullYear())}-${pad(zoned.getMonth() + 1)}-${pad(zoned.getDate())}`,
    time: `${pad(zoned.getHours())}:${pad(zoned.getMinutes())}`,
  };
}

/** Today's date in a zone, 'YYYY-MM-DD'. */
export function todayIn(timeZone: string, now: Date = new Date()): LocalDate {
  return utcToZonedParts(now.toISOString(), timeZone).date;
}

/** A calendar date plus a whole number of days (negative goes back), 'YYYY-MM-DD'. */
export function addDaysToDate(date: LocalDate, days: number): LocalDate {
  const parts = parseDateParts(date);
  if (!parts) throw new RangeError(`Invalid date: ${date}`);
  const [year, month, day] = parts;
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

/** The instant (ms) a day starts in a zone: the local midnight of the day `at` falls on. */
export function startOfDayIn(timeZone: string, at: string | Date): number {
  const iso = typeof at === 'string' ? at : at.toISOString();
  return Date.parse(zonedToUtc(utcToZonedParts(iso, timeZone).date, '00:00', timeZone));
}

/** Whether an instant is before now. */
export function isPast(iso: string, now: Date = new Date()): boolean {
  return Date.parse(iso) < now.getTime();
}

function formatClock(minutes: number, withPeriod: boolean): string {
  const hours24 = Math.floor(minutes / 60);
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const time = `${String(hours12)}:${String(minutes % 60).padStart(2, '0')}`;
  return withPeriod ? `${time} ${hours24 < 12 ? 'AM' : 'PM'}` : time;
}

/**
 * "8:00–11:00 PM", "11:00 AM–2:00 PM" or "8:00 PM", from 'HH:mm' values. An end at or before the
 * start (overnight) always shows both periods: "11:00 PM–10:00 PM", never "11:00–10:00 PM".
 */
export function formatTimeRange(startTime: LocalTime, endTime?: LocalTime): string {
  const start = parseTime(startTime);
  if (start === undefined) return '';
  const end = endTime === undefined ? undefined : parseTime(endTime);
  if (end === undefined) return formatClock(start, true);
  const samePeriod = end > start && start < 720 === end < 720;
  return `${formatClock(start, !samePeriod)}–${formatClock(end, true)}`;
}

/** "Sat, Jan 9", or "Sat, Jan 9, 2027" when it isn't the current year. */
function formatDay(date: LocalDate, currentYear: string): string {
  const parts = parseDateParts(date);
  if (!parts) return '';
  const [year, month, day] = parts;
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(date.slice(0, 4) === currentYear ? {} : { year: 'numeric' }),
  });
}

/** An instant's day in the viewer's zone: "Sat, Jan 9", with the year when it isn't this year. */
export function formatDate(iso: string, viewerZone: string, now: Date = new Date()): string {
  return formatDay(utcToZonedParts(iso, viewerZone).date, todayIn(viewerZone, now).slice(0, 4));
}

/** 'America/New_York' → "New York"; 'Europe/Berlin' → "Berlin". */
export function zoneCity(timeZone: string): string {
  return (timeZone.split('/').pop() ?? timeZone).replace(/_/g, ' ');
}

export interface FormatWhenOptions {
  /** Where the viewer is; times are shown in this zone. */
  viewerZone: string;
  /** Where it happens. */
  eventZone?: string;
  /** Add the local time where it happens when that differs from the viewer's (in-person events). */
  showEventZone?: boolean;
  now?: Date;
}

/**
 * "Sat, Jan 9 · 8:00–11:00 PM" in the viewer's zone, with the year when it isn't this year.
 * With `showEventZone`, and a venue clock that differs from the viewer's:
 * "Sat, Jan 9 · 2:00–5:00 PM your time (8:00–11:00 PM in New York)", and the venue's day when it differs.
 */
export function formatWhen(startsAt: string, endsAt: string | undefined, options: FormatWhenOptions): string {
  const { viewerZone, eventZone, showEventZone = false, now = new Date() } = options;
  const describe = (zone: string) => {
    const start = utcToZonedParts(startsAt, zone);
    const end = endsAt ? utcToZonedParts(endsAt, zone) : undefined;
    return { day: start.date, range: formatTimeRange(start.time, end?.time) };
  };
  const viewer = describe(viewerZone);
  const main = `${formatDay(viewer.day, todayIn(viewerZone, now).slice(0, 4))} · ${viewer.range}`;
  if (!showEventZone || !eventZone || eventZone === viewerZone) return main;

  const venue = describe(eventZone);
  if (venue.day === viewer.day && venue.range === viewer.range) return main;
  const venueDay = venue.day === viewer.day ? '' : `${formatDay(venue.day, todayIn(eventZone, now).slice(0, 4))}, `;
  return `${main} your time (${venueDay}${venue.range} in ${zoneCity(eventZone)})`;
}

/** Zones listed first in the time zone select; the rest follow alphabetically. */
export const COMMON_TIME_ZONES: readonly string[] = [
  'America/Los_Angeles',
  'America/Denver',
  'America/Chicago',
  'America/New_York',
  'America/Toronto',
  'America/Sao_Paulo',
  'Europe/London',
  'Europe/Lisbon',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Vienna',
  'Asia/Jerusalem',
  'Asia/Tokyo',
  'Australia/Sydney',
  'UTC',
];

/** Every zone this browser knows, common ones first, with the viewer's own zone guaranteed to be listed. */
export function timeZoneOptions(viewerZone: string = viewerTimeZone()): { common: string[]; others: string[] } {
  const supported = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
  const common = [...new Set([viewerZone, ...COMMON_TIME_ZONES])].filter(isValidTimeZone);
  const others = supported.filter((zone) => !common.includes(zone));
  return { common, others };
}
