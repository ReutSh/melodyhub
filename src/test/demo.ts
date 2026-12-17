import type { Opportunity, OpportunityInput } from '../types';
import { utcToZonedParts } from '../utils/time';

/**
 * The "now" unit tests seed the demo data at: the moment the mock data was written for, so mock
 * events fall on the dates the tests expect (Jan–Mar 2027). src/test/setup.ts reseeds before each test.
 */
export const MOCK_NOW = new Date('2026-12-16T09:00:00.000Z');

/** A stored opportunity as the form would enter it again: its local date and times in its own zone. */
export function toInput(opportunity: Opportunity): OpportunityInput {
  const { startsAt, endsAt, timeZone } = opportunity;
  const serverFields = new Set(['id', 'authorId', 'createdAt', 'startsAt', 'endsAt', 'timeZone']);
  const fields = Object.fromEntries(Object.entries(opportunity).filter(([key]) => !serverFields.has(key)));
  if (!startsAt || !timeZone) return fields as unknown as OpportunityInput;
  const start = utcToZonedParts(startsAt, timeZone);
  return {
    ...fields,
    eventDate: start.date,
    startTime: start.time,
    ...(endsAt ? { endTime: utcToZonedParts(endsAt, timeZone).time } : {}),
    timeZone,
  } as unknown as OpportunityInput;
}
