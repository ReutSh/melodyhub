import { addDaysToDate, parseDateParts, todayIn, zonedToUtc, type LocalTime } from '../../utils/time';

/**
 * Relative dates for the mock data (specs/stage-1.md §14.2): mock files describe each date
 * relative to "now", and seedDemoData(now) turns them into UTC ISO strings. Tests pass a fixed now.
 */
export interface DemoClock {
  readonly now: Date;
  /** An instant before now: `ago({ days: 2, hours: 3 })`. */
  ago(offset: { days?: number; hours?: number; minutes?: number }): string;
  /** A wall-clock time in a zone, a number of calendar days from today there (negative = past). */
  daysFromNow(days: number, time: LocalTime, timeZone: string): string;
  /** `startsAt`, `endsAt` and `timeZone` for an opportunity, ready to spread into it. */
  schedule(days: number, start: LocalTime, end: LocalTime | undefined, timeZone: string): {
    startsAt: string;
    endsAt?: string;
    timeZone: string;
  };
  /**
   * Like schedule, on the first `weekday` (0 = Sunday … 6 = Saturday) at least `minDays` from today there,
   * for mock text that names the day ("Monday metal jam").
   */
  scheduleOnWeekday(
    weekday: number,
    minDays: number,
    start: LocalTime,
    end: LocalTime | undefined,
    timeZone: string,
  ): { startsAt: string; endsAt?: string; timeZone: string };
}

const MINUTE_MS = 60_000;

export function createDemoClock(now: Date): DemoClock {
  const daysFromNow = (days: number, time: LocalTime, timeZone: string) =>
    zonedToUtc(addDaysToDate(todayIn(timeZone, now), days), time, timeZone);
  const schedule: DemoClock['schedule'] = (days, start, end, timeZone) => ({
    startsAt: daysFromNow(days, start, timeZone),
    // An end time earlier than the start is the next day, as the form saves it (an overnight show).
    ...(end ? { endsAt: daysFromNow(end < start ? days + 1 : days, end, timeZone) } : {}),
    timeZone,
  });
  return {
    now,
    ago: ({ days = 0, hours = 0, minutes = 0 }) =>
      new Date(now.getTime() - ((days * 24 + hours) * 60 + minutes) * MINUTE_MS).toISOString(),
    daysFromNow,
    schedule,
    scheduleOnWeekday: (weekday, minDays, start, end, timeZone) => {
      const parts = parseDateParts(addDaysToDate(todayIn(timeZone, now), minDays));
      if (!parts) throw new RangeError(`Invalid zone: ${timeZone}`);
      const [year, month, day] = parts;
      const dayOfWeek = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
      return schedule(minDays + ((weekday - dayOfWeek + 7) % 7), start, end, timeZone);
    },
  };
}
