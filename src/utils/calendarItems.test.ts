import { describe, expect, it } from 'vitest';
import type { CalendarItem } from '../types';
import { itemStatus, itemTime } from './calendarItems';

const ZONE = 'America/New_York';
const TODAY = '2027-01-13';
const NOW = new Date('2027-01-13T20:00:00.000Z'); // 3 PM in New York

const item = (fields: Partial<CalendarItem>): CalendarItem => ({
  id: 'o1',
  opportunityId: 'o1',
  kind: 'start',
  title: 'Show',
  startsAt: '2027-01-20T01:00:00.000Z',
  type: 'event',
  status: 'open',
  href: '/opportunities/o1',
  ...fields,
});
const status = (fields: Partial<CalendarItem>) => itemStatus(item(fields), ZONE, TODAY, NOW);

describe('itemStatus', () => {
  it('names "full" in each type’s words', () => {
    expect(status({ status: 'full' })).toEqual({ key: 'full', name: 'Sold out' });
    expect(status({ status: 'full', type: 'replacement' })).toEqual({ key: 'full', name: 'Replacement found' });
    expect(status({ status: 'full', type: 'gig' })).toEqual({ key: 'full', name: 'Filled' });
    expect(status({ status: 'full', type: 'jam' })).toEqual({ key: 'full', name: 'Full' });
    expect(status({ status: 'full', kind: 'deadline' })).toEqual({ key: 'full', name: 'Sold out' });
    expect(status({ status: 'waitlist' })).toEqual({ key: 'waitlist', name: 'Waitlist open' });
    expect(status({})).toEqual({ key: 'open', name: 'Open' });
  });

  it('greys what has passed, but cancelled and postponed keep their colour', () => {
    const past = '2027-01-10T01:00:00.000Z';
    expect(status({ startsAt: past, status: 'full' })).toEqual({ key: 'past', name: 'Date passed' });
    expect(status({ startsAt: past, status: 'cancelled' }).key).toBe('cancelled');
    expect(status({ startsAt: past, status: 'postponed' }).key).toBe('postponed');
  });

  it('decides "past" by the viewer’s day: 03:00Z today is yesterday evening in New York', () => {
    expect(status({ startsAt: '2027-01-13T03:00:00.000Z' })).toEqual({ key: 'past', name: 'Date passed' });
    expect(status({ startsAt: '2027-01-13T15:00:00.000Z' }).key).toBe('open'); // earlier today: still today's
  });

  it('an overnight show that ends today isn’t past yet', () => {
    expect(status({ startsAt: '2027-01-13T03:00:00.000Z', endsAt: '2027-01-13T07:00:00.000Z' }).key).toBe('open');
  });

  it('a deadline is closed from its minute, even earlier today', () => {
    expect(status({ kind: 'deadline', startsAt: '2027-01-13T14:00:00.000Z' })).toEqual({ key: 'past', name: 'Closed' }); // 9 AM
    expect(status({ kind: 'deadline', startsAt: '2027-01-13T23:00:00.000Z' }).key).toBe('open'); // 6 PM
  });

  it('"to be announced" is never past', () => {
    expect(status({ startsAt: null, status: 'open' }).key).toBe('open');
  });

  it('itemTime: an overnight show shows its end, the next morning; one ending days later shows only the start', () => {
    expect(itemTime(item({ startsAt: '2027-01-21T03:00:00.000Z', endsAt: '2027-01-21T06:00:00.000Z' }), ZONE)).toBe('10:00 PM–1:00 AM');
    expect(itemTime(item({ startsAt: '2027-01-20T23:00:00.000Z', endsAt: '2027-01-23T02:00:00.000Z' }), ZONE)).toBe('6:00 PM');
    expect(itemTime(item({ startsAt: '2027-01-21T03:00:00.000Z', endsAt: '2027-01-21T06:00:00.000Z' }), ZONE, true)).toBe('10:00 PM');
  });
});
