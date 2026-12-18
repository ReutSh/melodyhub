import { describe, expect, it } from 'vitest';
import { store } from '../services/store';
import {
  actionLabels,
  formatCompensation,
  formatDeadline,
  formatEventWhen,
  formatMoney,
  formatParticipationFee,
  formatPlace,
  formatSpots,
  formatStatusNotice,
  isPastOpportunity,
  OPPORTUNITY_TYPE_CONFIG,
  OPPORTUNITY_TYPES,
  participationKindFor,
  responseClosedReason,
  STATUS_BADGES,
  typeLabel,
} from './opportunity';
import { parseTime, zonedToUtc } from './time';

describe('OPPORTUNITY_TYPE_CONFIG', () => {
  it('has the spec’s wording for every type', () => {
    expect(OPPORTUNITY_TYPES).toEqual(['gig', 'collaboration', 'jam', 'replacement', 'event']);
    expect(Object.fromEntries(OPPORTUNITY_TYPES.map((type) => [type, OPPORTUNITY_TYPE_CONFIG[type]]))).toMatchObject({
      gig: { badge: 'Gig', description: 'Hire musicians for a show or event' },
      collaboration: { badge: 'Collaboration', description: 'Find people to make music with' },
      jam: { badge: 'Jam session', description: 'Invite players to jam' },
      replacement: { badge: 'Replacement', description: 'Find a sub for a booked gig' },
      event: { badge: 'Event', description: 'A show, workshop or open mic to attend' },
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
    format: 'in_person' as const,
  };
  const jan1 = { now: new Date('2027-01-01T12:00:00.000Z'), viewerZone: NY };

  it('formatEventWhen shows the viewer’s time, the venue’s when it differs, or "Flexible dates"', () => {
    expect(formatEventWhen(show, jan1)).toBe('Sat, Jan 9 · 8:00–11:00 PM');
    expect(formatEventWhen(show, { ...jan1, now: new Date('2026-12-17T12:00:00.000Z') })).toBe('Sat, Jan 9, 2027 · 8:00–11:00 PM');
    expect(formatEventWhen(show, { ...jan1, viewerZone: 'America/Chicago' })).toBe(
      'Sat, Jan 9 · 7:00–10:00 PM your time (8:00–11:00 PM in New York)',
    );
    // Online: no venue clock.
    expect(formatEventWhen({ ...show, format: 'online' }, { ...jan1, viewerZone: 'America/Chicago' })).toBe('Sat, Jan 9 · 7:00–10:00 PM');
    expect(formatEventWhen({ format: 'online' }, jan1)).toBe('Flexible dates');
  });

  it('isPastOpportunity: only dated events whose day, in the viewer’s zone, is before today', () => {
    const on = (iso: string) => ({ now: new Date(iso), viewerZone: NY });
    expect(isPastOpportunity(show, on('2027-01-10T17:00:00.000Z'))).toBe(true);
    // Later the same evening it's still "today", even after it ended.
    expect(isPastOpportunity(show, on('2027-01-10T04:30:00.000Z'))).toBe(false);
    expect(isPastOpportunity({}, on('2030-01-01T00:00:00.000Z'))).toBe(false);
  });
});

describe('participation wording and rules (product §13.2–§13.3)', () => {
  const byId = (id: string) => {
    const found = store.opportunities.find((o) => o.id === id);
    if (!found) throw new Error(id);
    return found;
  };
  const NOW = new Date('2026-12-16T09:00:00.000Z');
  const where = { now: NOW, viewerZone: 'America/New_York' };

  it('names the action by type and kind, and the button by my status', () => {
    expect(actionLabels(byId('o1'))).toMatchObject({ respond: 'Apply', withdraw: 'Withdraw application', byStatus: { pending: 'Applied · Pending', confirmed: 'Accepted', declined: 'Not selected' } });
    expect(actionLabels(byId('o7')).respond).toBe('Apply to sub');
    expect(actionLabels(byId('o5'))).toMatchObject({ respond: 'Join the jam', withdraw: 'Unregister', byStatus: { confirmed: 'You’re in' } });
    expect(actionLabels(byId('o11'))).toMatchObject({ respond: 'RSVP', withdraw: 'Not going', byStatus: { confirmed: 'Going' } });
    expect(actionLabels(byId('o13'))).toMatchObject({ respond: 'Register', withdraw: 'Unregister', byStatus: { confirmed: 'Registered', waitlisted: 'Waitlisted' } });
    expect(participationKindFor(byId('o12'))).toBe('registration');
    expect(typeLabel(byId('o13'))).toBe('Open mic');
    expect(typeLabel(byId('o5'))).toBe('Jam session');
  });

  it('formats spots, deadlines and notices', () => {
    expect(formatSpots(byId('o16'), { total: 4, confirmed: 3, waitlisted: 0, pending: 0 })).toBe('3 of 4 spots filled');
    expect(formatSpots(byId('o14'), { total: null, confirmed: 12, waitlisted: 0, pending: 0 })).toBe('12 going');
    expect(formatDeadline(byId('o18'), where)).toMatch(/^Apply by (Mon|Tue|Wed|Thu|Fri|Sat|Sun), Dec 21$/);
    expect(formatDeadline(byId('o12'), where)).toMatch(/^Register by /);
    expect(formatDeadline(byId('o18'), { ...where, now: new Date('2027-01-01T00:00:00.000Z') })).toBe('Applications closed');
    expect(formatDeadline(byId('o11'), where)).toBeUndefined();
    expect(formatStatusNotice(byId('o14'), where)).toBe('Cancelled by the organizer on Sun, Dec 13: The rooftop permit fell through');
    expect(formatStatusNotice(byId('o19'), where)).toBe('Moved from Sat, Dec 26 to Sun, Jan 10, 2027. The vinyl pressing is late');
    expect(formatStatusNotice(byId('o20'), where)).toBe('Postponed: new date to be announced. Waiting for the park permit');
    expect(formatStatusNotice(byId('o11'), where)).toBeUndefined();
    expect(STATUS_BADGES).toEqual({ open: undefined, full: 'Full', waitlist: 'Waitlist open', postponed: 'Postponed', cancelled: 'Cancelled' });
    expect(formatPlace(byId('o12'))).toBe('Online');
    expect(formatPlace(byId('o4'))).toBe('Manchester, UK · and online');
  });

  it('says why new responses are closed', () => {
    expect(responseClosedReason(byId('o11'), NOW)).toBeUndefined();
    expect(responseClosedReason(byId('o15'), NOW)).toBeUndefined(); // waitlist: you can join it
    expect(responseClosedReason(byId('o17'), NOW)).toBe('Full');
    expect(responseClosedReason(byId('o14'), NOW)).toBe('Cancelled');
    expect(responseClosedReason(byId('o20'), NOW)).toBe('Responses paused until the new date is set');
    expect(responseClosedReason(byId('o22'), NOW)).toBe('This date has passed');
    expect(responseClosedReason(byId('o2'), new Date('2026-12-18T00:00:00.000Z'))).toBe('Applications closed');
  });
});
