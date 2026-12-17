import { describe, expect, it } from 'vitest';
import {
  formatCompensation,
  formatEventWhen,
  formatMoney,
  formatParticipationFee,
  formatTimeRange,
  isPastOpportunity,
  OPPORTUNITY_TYPE_CONFIG,
  OPPORTUNITY_TYPES,
  parseLocalDate,
  parseTime,
  todayLocal,
} from './opportunity';

describe('OPPORTUNITY_TYPE_CONFIG', () => {
  it('has the spec’s wording for every type', () => {
    expect(OPPORTUNITY_TYPES).toEqual(['gig', 'collaboration', 'jam', 'replacement']);
    expect(Object.fromEntries(OPPORTUNITY_TYPES.map((type) => [type, OPPORTUNITY_TYPE_CONFIG[type]]))).toMatchObject({
      gig: { badge: 'Gig', description: 'Hire musicians for a show or event', cta: 'I’m interested', activeCta: 'Interested' },
      collaboration: { badge: 'Collaboration', description: 'Find people to make music with', cta: 'Apply', activeCta: 'Applied' },
      jam: { badge: 'Jam session', description: 'Invite players to jam', cta: 'Join the jam', activeCta: 'You’re in' },
      replacement: { badge: 'Replacement', description: 'Find a sub for a booked gig', cta: 'Apply to sub', activeCta: 'Applied' },
    });
  });

  it('has the per-type minimums from §8.1', () => {
    expect(OPPORTUNITY_TYPE_CONFIG.gig).toMatchObject({ minRoles: 1, minGenres: 0, dateRequired: true });
    expect(OPPORTUNITY_TYPE_CONFIG.collaboration).toMatchObject({ minRoles: 1, minGenres: 1, dateRequired: false });
    expect(OPPORTUNITY_TYPE_CONFIG.jam).toMatchObject({ minRoles: 0, minGenres: 1, dateRequired: true });
    expect(OPPORTUNITY_TYPE_CONFIG.replacement).toMatchObject({ minRoles: 0, minGenres: 0, dateRequired: true });
  });
});

describe('money and pay', () => {
  it.each([
    [250, 'USD', '$250'],
    [10, 'EUR', '€10'],
    [99.5, 'GBP', '£99.50'],
    [1200, 'ILS', '₪1,200'],
    [40, 'CAD', 'CA$40'],
    [40, 'AUD', 'A$40'],
  ] as const)('formatMoney(%s, %s) → %s', (amount, currency, text) => {
    expect(formatMoney(amount, currency)).toBe(text);
  });

  it('formatCompensation', () => {
    expect(formatCompensation({ paid: true, amount: 250, currency: 'USD', basis: 'per-musician' })).toBe('Paid · $250 per musician');
    expect(formatCompensation({ paid: true, amount: 30, currency: 'EUR', basis: 'hourly' })).toBe('Paid · €30 per hour');
    expect(formatCompensation({ paid: true, amount: 600, currency: 'GBP', basis: 'flat-fee' })).toBe('Paid · £600 flat fee');
    expect(formatCompensation({ paid: false })).toBe('Unpaid');
  });

  it('formatParticipationFee', () => {
    expect(formatParticipationFee(undefined)).toBe('Free to join');
    expect(formatParticipationFee({ amount: 10, currency: 'EUR' })).toBe('Fee · €10');
  });
});

describe('dates and times', () => {
  it('parseLocalDate accepts real calendar dates only', () => {
    expect(parseLocalDate('2027-02-28')?.getDate()).toBe(28);
    expect(parseLocalDate('2028-02-29')?.getDate()).toBe(29); // leap year
    for (const bad of ['2027-02-29', '2027-02-30', '2027-13-01', '2027-1-5', 'tomorrow', '']) {
      expect(parseLocalDate(bad), bad).toBeUndefined();
    }
  });

  it('parseTime accepts 24-hour HH:mm only', () => {
    expect(parseTime('00:00')).toBe(0);
    expect(parseTime('20:30')).toBe(1230);
    expect(parseTime('23:59')).toBe(1439);
    for (const bad of ['24:00', '7:30', '12:60', '8pm', '']) expect(parseTime(bad), bad).toBeUndefined();
  });

  it('formatTimeRange shares AM/PM when both times are in the same half of the day', () => {
    expect(formatTimeRange('20:00', '23:00')).toBe('8:00–11:00 PM');
    expect(formatTimeRange('11:00', '14:30')).toBe('11:00 AM–2:30 PM');
    expect(formatTimeRange('00:15')).toBe('12:15 AM');
    expect(formatTimeRange('12:00')).toBe('12:00 PM');
  });

  it('formatEventWhen', () => {
    expect(formatEventWhen({ eventDate: '2027-01-09', startTime: '20:00', endTime: '23:00' }, '2027-01-01')).toBe('Sat, Jan 9 · 8:00–11:00 PM');
    expect(formatEventWhen({ eventDate: '2027-01-09', startTime: '20:00' }, '2026-12-17')).toBe('Sat, Jan 9, 2027 · 8:00 PM');
    expect(formatEventWhen({ eventDate: '2027-03-12' }, '2027-01-01')).toBe('Fri, Mar 12');
    expect(formatEventWhen({}, '2027-01-01')).toBe('Flexible dates');
  });

  it('todayLocal uses the local calendar date', () => {
    expect(todayLocal(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05');
    expect(todayLocal(new Date(2027, 11, 31, 0, 1))).toBe('2027-12-31');
  });

  it('isPastOpportunity: only dated events before today', () => {
    expect(isPastOpportunity({ eventDate: '2027-01-08' }, '2027-01-09')).toBe(true);
    expect(isPastOpportunity({ eventDate: '2027-01-09' }, '2027-01-09')).toBe(false);
    expect(isPastOpportunity({}, '2030-01-01')).toBe(false);
    expect(isPastOpportunity({ eventDate: '' }, '2030-01-01')).toBe(false);
  });
});
