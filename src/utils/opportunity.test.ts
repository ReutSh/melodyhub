import { describe, expect, it } from 'vitest';
import {
  formatCompensation,
  formatEventWhen,
  formatMoney,
  formatParticipationFee,
  isPastOpportunity,
  OPPORTUNITY_TYPE_CONFIG,
  OPPORTUNITY_TYPES,
} from './opportunity';
import { parseTime, zonedToUtc } from './time';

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
  it('parseTime accepts 24-hour HH:mm only', () => {
    expect(parseTime('00:00')).toBe(0);
    expect(parseTime('20:30')).toBe(1230);
    expect(parseTime('23:59')).toBe(1439);
    for (const bad of ['24:00', '7:30', '12:60', '8pm', '']) expect(parseTime(bad), bad).toBeUndefined();
  });

  const NY = 'America/New_York';
  const show = {
    startsAt: zonedToUtc('2027-01-09', '20:00', NY),
    endsAt: zonedToUtc('2027-01-09', '23:00', NY),
    timeZone: NY,
    location: 'Blue Lantern Room, Brooklyn, NY',
  };
  const jan1 = { now: new Date('2027-01-01T12:00:00.000Z'), viewerZone: NY };

  it('formatEventWhen shows the viewer’s time, the venue’s when it differs, or "Flexible dates"', () => {
    expect(formatEventWhen(show, jan1)).toBe('Sat, Jan 9 · 8:00–11:00 PM');
    expect(formatEventWhen(show, { ...jan1, now: new Date('2026-12-17T12:00:00.000Z') })).toBe('Sat, Jan 9, 2027 · 8:00–11:00 PM');
    expect(formatEventWhen(show, { ...jan1, viewerZone: 'America/Chicago' })).toBe(
      'Sat, Jan 9 · 7:00–10:00 PM your time (8:00–11:00 PM in New York)',
    );
    // Remote: no venue clock.
    expect(formatEventWhen({ ...show, location: 'Remote' }, { ...jan1, viewerZone: 'America/Chicago' })).toBe('Sat, Jan 9 · 7:00–10:00 PM');
    expect(formatEventWhen({ location: 'Remote' }, jan1)).toBe('Flexible dates');
  });

  it('isPastOpportunity: only dated events whose day, in the viewer’s zone, is before today', () => {
    const on = (iso: string) => ({ now: new Date(iso), viewerZone: NY });
    expect(isPastOpportunity(show, on('2027-01-10T17:00:00.000Z'))).toBe(true);
    // Later the same evening it's still "today", even after it ended.
    expect(isPastOpportunity(show, on('2027-01-10T04:30:00.000Z'))).toBe(false);
    expect(isPastOpportunity({}, on('2030-01-01T00:00:00.000Z'))).toBe(false);
  });
});
