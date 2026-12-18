import type { Opportunity, OpportunityInput } from '../types';
import { utcToZonedParts } from '../utils/time';

/**
 * The "now" unit tests seed the demo data at: the moment the mock data was written for, so mock
 * events fall on the dates the tests expect (Jan–Mar 2027). src/test/setup.ts reseeds before each test.
 */
export const MOCK_NOW = new Date('2026-12-16T09:00:00.000Z');

/** A stored opportunity as the form would enter it again: its local dates and times in its own zone. */
export function toInput(opportunity: Opportunity): OpportunityInput {
  const { startsAt, endsAt, timeZone, deadline } = opportunity;
  const serverFields = new Set(['id', 'authorId', 'createdAt', 'updatedAt', 'startsAt', 'endsAt', 'timeZone', 'deadline', 'status', 'statusSource', 'statusNote']);
  const fields = Object.fromEntries(Object.entries(opportunity).filter(([key]) => !serverFields.has(key)));
  const zone = timeZone ?? 'UTC';
  const start = startsAt ? utcToZonedParts(startsAt, zone) : undefined;
  const due = deadline ? utcToZonedParts(deadline, zone) : undefined;
  return {
    ...fields,
    ...(start ? { eventDate: start.date, startTime: start.time } : {}),
    ...(start && endsAt ? { endTime: utcToZonedParts(endsAt, zone).time } : {}),
    ...(timeZone ? { timeZone } : {}),
    ...(due ? { deadlineDate: due.date, deadlineTime: due.time } : {}),
  } as unknown as OpportunityInput;
}
