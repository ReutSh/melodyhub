import { describe, expect, it } from 'vitest';
import { dayHeading, daysToRange, isLocalDate, monthWeeks, periodTitle, shiftPeriod, visibleDays, weekDays } from './calendarGrid';

describe('calendarGrid', () => {
  it('builds a month as whole weeks from Sunday', () => {
    const weeks = monthWeeks('2027-01-15');
    expect(weeks).toHaveLength(6);
    expect(weeks[0]?.[0]).toBe('2026-12-27');
    expect(weeks.at(-1)?.[6]).toBe('2027-02-06');
    expect(monthWeeks('2026-02-10')).toHaveLength(4); // Feb 2026 starts on a Sunday
    expect(weekDays('2027-01-13')).toEqual(['2027-01-10', '2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15', '2027-01-16']);
  });

  it('moves by a month or a week, and clamps the day at month ends', () => {
    expect(shiftPeriod('2027-01-31', 'month', 1)).toBe('2027-02-28');
    expect(shiftPeriod('2027-01-31', 'agenda', -1)).toBe('2026-12-31');
    expect(shiftPeriod('2027-03-14', 'week', 1)).toBe('2027-03-21'); // across the US DST change
  });

  it('titles periods and days', () => {
    expect(periodTitle('2027-01-15', 'month')).toBe('January 2027');
    expect(periodTitle('2027-01-13', 'week')).toBe('Jan 10 – 16, 2027');
    expect(periodTitle('2027-01-29', 'week')).toBe('Jan 24 – 30, 2027');
    expect(periodTitle('2027-02-01', 'week')).toBe('Jan 31 – Feb 6, 2027');
    expect(periodTitle('2026-12-30', 'week')).toBe('Dec 27, 2026 – Jan 2, 2027');
    expect(dayHeading('2027-01-09', '2027-01-09')).toBe('Today');
    expect(dayHeading('2027-01-10', '2027-01-09')).toBe('Tomorrow');
    expect(dayHeading('2027-01-08', '2027-01-09')).toBe('Yesterday');
    expect(dayHeading('2027-01-16', '2027-01-09')).toBe('Sat, Jan 16');
    expect(dayHeading('2028-01-15', '2027-01-09')).toBe('Sat, Jan 15, 2028');
  });

  it('covers a view’s days in the viewer’s zone, midnight to midnight', () => {
    expect(visibleDays('2027-01-15', 'agenda')).toEqual({ first: '2027-01-01', last: '2027-01-31' });
    expect(visibleDays('2027-01-15', 'month')).toEqual({ first: '2026-12-27', last: '2027-02-06' });
    expect(daysToRange('2027-03-14', '2027-03-14', 'America/New_York')).toEqual({ from: '2027-03-14T05:00:00.000Z', to: '2027-03-15T04:00:00.000Z' });
  });

  it('accepts only real dates', () => {
    expect(isLocalDate('2027-02-28')).toBe(true);
    expect(isLocalDate('2027-02-30')).toBe(false);
    expect(isLocalDate('2027-2-3')).toBe(false);
    expect(isLocalDate(null)).toBe(false);
  });
});
