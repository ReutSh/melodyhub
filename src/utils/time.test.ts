import { describe, expect, it } from 'vitest';
import {
  addDaysToDate,
  formatTimeRange,
  formatWhen,
  isPast,
  isValidTimeZone,
  parseDateParts,
  startOfDayIn,
  timeZoneOptions,
  todayIn,
  utcToZonedParts,
  zoneCity,
  zonedToUtc,
} from './time';

describe('zonedToUtc / utcToZonedParts', () => {
  it('converts a wall-clock time in a zone to UTC, and back', () => {
    expect(zonedToUtc('2027-01-15', '20:00', 'America/New_York')).toBe('2027-01-16T01:00:00.000Z');
    expect(utcToZonedParts('2027-01-16T01:00:00.000Z', 'America/New_York')).toEqual({ date: '2027-01-15', time: '20:00' });
    expect(utcToZonedParts('2027-01-16T01:00:00.000Z', 'Europe/Berlin')).toEqual({ date: '2027-01-16', time: '02:00' });
  });

  it('handles the New York daylight-saving change on the morning of 2027-03-14', () => {
    // Before the change (EST, UTC−5) and after it (EDT, UTC−4).
    expect(zonedToUtc('2027-03-14', '01:30', 'America/New_York')).toBe('2027-03-14T06:30:00.000Z');
    expect(zonedToUtc('2027-03-14', '09:00', 'America/New_York')).toBe('2027-03-14T13:00:00.000Z');
    // 02:30 doesn't exist that night: it moves forward by the gap, to 03:30 EDT.
    expect(zonedToUtc('2027-03-14', '02:30', 'America/New_York')).toBe('2027-03-14T07:30:00.000Z');
    // The day before and after keep the same wall-clock time, not the same UTC time.
    expect(zonedToUtc('2027-03-13', '20:00', 'America/New_York')).toBe('2027-03-14T01:00:00.000Z');
    expect(zonedToUtc('2027-03-15', '20:00', 'America/New_York')).toBe('2027-03-16T00:00:00.000Z');
  });

  it('rejects invalid dates, times and zones', () => {
    expect(() => zonedToUtc('2027-02-30', '20:00', 'UTC')).toThrow(RangeError);
    expect(() => zonedToUtc('2027-02-03', '24:00', 'UTC')).toThrow(RangeError);
    expect(() => zonedToUtc('2027-02-03', '20:00', 'Mars/Olympus')).toThrow(RangeError);
  });
});

describe('dates and days', () => {
  it('validates calendar dates and zones', () => {
    expect(parseDateParts('2028-02-29')).toEqual([2028, 2, 29]);
    expect(parseDateParts('2027-02-29')).toBeUndefined();
    expect(isValidTimeZone('Asia/Jerusalem')).toBe(true);
    expect(isValidTimeZone('Nowhere/Special')).toBe(false);
    expect(isValidTimeZone('')).toBe(false);
  });

  it('gives "today" in the requested zone, near midnight', () => {
    const now = new Date('2027-01-15T23:30:00.000Z');
    expect(todayIn('UTC', now)).toBe('2027-01-15');
    expect(todayIn('Europe/Berlin', now)).toBe('2027-01-16'); // 00:30 the next day
    expect(todayIn('America/Los_Angeles', now)).toBe('2027-01-15'); // 15:30
  });

  it('adds days across months, years and leap days', () => {
    expect(addDaysToDate('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDaysToDate('2028-03-01', -1)).toBe('2028-02-29');
  });

  it('finds the start of the day in a zone, including a daylight-saving day', () => {
    expect(new Date(startOfDayIn('America/New_York', '2027-03-14T18:00:00.000Z')).toISOString()).toBe('2027-03-14T05:00:00.000Z');
    expect(new Date(startOfDayIn('Europe/Berlin', '2027-01-15T23:30:00.000Z')).toISOString()).toBe('2027-01-15T23:00:00.000Z');
  });

  it('isPast compares instants', () => {
    const now = new Date('2027-01-15T12:00:00.000Z');
    expect(isPast('2027-01-15T11:59:59.000Z', now)).toBe(true);
    expect(isPast('2027-01-15T12:00:01.000Z', now)).toBe(false);
  });
});

describe('formatWhen', () => {
  const now = new Date('2027-01-05T12:00:00.000Z');
  const startsAt = zonedToUtc('2027-01-09', '20:00', 'America/New_York');
  const endsAt = zonedToUtc('2027-01-09', '23:00', 'America/New_York');

  it('shows the time in the viewer’s zone', () => {
    expect(formatWhen(startsAt, endsAt, { viewerZone: 'America/New_York', now })).toBe('Sat, Jan 9 · 8:00–11:00 PM');
    expect(formatWhen(startsAt, undefined, { viewerZone: 'America/New_York', now })).toBe('Sat, Jan 9 · 8:00 PM');
  });

  it('adds the year when it isn’t this year', () => {
    const later = zonedToUtc('2028-01-08', '20:00', 'America/New_York');
    expect(formatWhen(later, undefined, { viewerZone: 'America/New_York', now })).toBe('Sat, Jan 8, 2028 · 8:00 PM');
  });

  it('for a viewer in another zone, adds the venue time, and the venue day when it differs', () => {
    expect(
      formatWhen(startsAt, endsAt, { viewerZone: 'America/Los_Angeles', eventZone: 'America/New_York', showEventZone: true, now }),
    ).toBe('Sat, Jan 9 · 5:00–8:00 PM your time (8:00–11:00 PM in New York)');
    expect(
      formatWhen(startsAt, endsAt, { viewerZone: 'Europe/Berlin', eventZone: 'America/New_York', showEventZone: true, now }),
    ).toBe('Sun, Jan 10 · 2:00–5:00 AM your time (Sat, Jan 9, 8:00–11:00 PM in New York)');
  });

  it('leaves the venue time out when the clocks agree, or when not asked', () => {
    const vienna = zonedToUtc('2027-02-21', '14:00', 'Europe/Vienna');
    expect(formatWhen(vienna, undefined, { viewerZone: 'Europe/Berlin', eventZone: 'Europe/Vienna', showEventZone: true, now })).toBe(
      'Sun, Feb 21 · 2:00 PM',
    );
    expect(formatWhen(startsAt, undefined, { viewerZone: 'Europe/Berlin', eventZone: 'America/New_York', now })).toBe(
      'Sun, Jan 10 · 2:00 AM',
    );
  });

  it('formats time ranges across noon', () => {
    expect(formatTimeRange('11:00', '14:00')).toBe('11:00 AM–2:00 PM');
    expect(formatTimeRange('20:00', '23:00')).toBe('8:00–11:00 PM');
    // Overnight: both periods, so the range never reads backwards.
    expect(formatTimeRange('23:00', '22:00')).toBe('11:00 PM–10:00 PM');
    expect(formatTimeRange('01:00', '00:30')).toBe('1:00 AM–12:30 AM');
    expect(formatTimeRange('22:00', '01:00')).toBe('10:00 PM–1:00 AM');
    expect(formatTimeRange('nope')).toBe('');
  });
});

describe('time zone options', () => {
  it('lists the viewer’s zone and the common zones first, without duplicates', () => {
    const { common, others } = timeZoneOptions('Asia/Tokyo');
    expect(common[0]).toBe('Asia/Tokyo');
    expect(new Set(common).size).toBe(common.length);
    expect(others).not.toContain('Asia/Tokyo');
    expect(zoneCity('America/New_York')).toBe('New York');
  });
});
