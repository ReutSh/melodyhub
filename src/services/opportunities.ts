import type { DistributiveOmit, Opportunity, OpportunityInput, OpportunityWithDetails, User } from '../types';
import { OpportunityValidationError, validateOpportunityInput } from '../utils/opportunityValidation';
import { zonedToUtc } from '../utils/time';
import { delay, simulateWrite } from './delay';
import { setMembership } from './membership';
import { getCurrentUserId } from './session';
import { getStoreGeneration, saveStore, store } from './store';

const byNewest = (a: Opportunity, b: Opportunity): number => Date.parse(b.createdAt) - Date.parse(a.createdAt);

function findUser(userId: string): User {
  const user = store.users.find((candidate) => candidate.id === userId);
  if (!user) throw new Error(`User ${userId} is missing from the mock data`);
  return user;
}

function findOpportunity(id: string): Opportunity {
  const opportunity = store.opportunities.find((candidate) => candidate.id === id);
  if (!opportunity) throw new Error(`Opportunity ${id} doesn’t exist`);
  return opportunity;
}

/** Joins an opportunity with its author and responses, then deep-copies the result. */
function toOpportunityWithDetails(opportunity: Opportunity): OpportunityWithDetails {
  const interests = store.opportunityInterests.filter((interest) => interest.opportunityId === opportunity.id);
  return structuredClone({
    ...opportunity,
    author: findUser(opportunity.authorId),
    interestedCount: interests.length,
    interestedByCurrentUser: interests.some((interest) => interest.userId === getCurrentUserId()),
  });
}

/** All opportunities, newest first. Synchronous: getFeed (feed.ts) adds the latency. */
export function listOpportunities(): OpportunityWithDetails[] {
  return [...store.opportunities].sort(byNewest).map(toOpportunityWithDetails);
}

/** All opportunities, newest first. */
export async function getOpportunities(): Promise<OpportunityWithDetails[]> {
  await delay();
  return listOpportunities();
}

/** One opportunity, or `null` if it doesn't exist. */
export async function getOpportunityById(id: string): Promise<OpportunityWithDetails | null> {
  await delay();
  const opportunity = store.opportunities.find((candidate) => candidate.id === id);
  return opportunity ? toOpportunityWithDetails(opportunity) : null;
}

let created = 0;

const trimAll = (values: string[]): string[] => values.map((value) => value.trim()).filter(Boolean);

/**
 * What a server would store: text trimmed, empty optional values dropped, only the type's own
 * fields kept, and what the type decides set (a replacement's roles, a jam's unpaid compensation).
 * Validation runs on the result, so a value can't pass as blank and then be stored with spaces.
 */
function normalize(input: OpportunityInput): OpportunityInput {
  const optional = (value: string | undefined) => (value?.trim() ? value.trim() : undefined);
  const common = {
    title: input.title.trim(),
    description: input.description.trim(),
    location: input.location.trim(),
    musiciansNeeded: input.musiciansNeeded,
    contact: input.contact.method === 'message' ? input.contact : { ...input.contact, value: input.contact.value.trim() },
    ...(optional(input.eventDate) ? { eventDate: optional(input.eventDate) } : {}),
    ...(optional(input.startTime) ? { startTime: optional(input.startTime) } : {}),
    ...(optional(input.endTime) ? { endTime: optional(input.endTime) } : {}),
    ...(optional(input.timeZone) ? { timeZone: optional(input.timeZone) } : {}),
  };
  // Required dates stay strings ('' if missing), so validation reports them.
  const eventDate = common.eventDate ?? '';
  const startTime = common.startTime ?? '';
  switch (input.type) {
    case 'gig':
      return { ...common, type: 'gig', eventDate, startTime, roles: trimAll(input.roles), compensation: input.compensation };
    case 'collaboration':
      return { ...common, type: 'collaboration', roles: trimAll(input.roles), genres: trimAll(input.genres), compensation: input.compensation };
    case 'jam':
      return {
        ...common,
        type: 'jam',
        eventDate,
        startTime,
        roles: trimAll(input.roles),
        genres: trimAll(input.genres),
        compensation: { paid: false },
        ...(input.participationFee ? { participationFee: input.participationFee } : {}),
      };
    case 'replacement': {
      const replacedRole = input.replacedRole.trim();
      return {
        ...common,
        type: 'replacement',
        eventDate,
        startTime,
        replacedRole,
        roles: [replacedRole],
        originalGigDetails: input.originalGigDetails.trim(),
        compensation: input.compensation,
      };
    }
  }
}

interface StoredSchedule {
  startsAt: string;
  endsAt?: string;
  timeZone: string;
}

/**
 * The stored row: the input's fields (without its local date and times), plus the UTC schedule and the server's
 * fields. Every type but a collaboration must have a schedule; that's checked here, not assumed.
 */
function toStoredOpportunity(
  fields: DistributiveOmit<Opportunity, 'id' | 'authorId' | 'createdAt' | 'startsAt' | 'endsAt' | 'timeZone'>,
  schedule: StoredSchedule | undefined,
  meta: { id: string; authorId: string; createdAt: string },
): Opportunity {
  if (fields.type === 'collaboration') return { ...fields, ...schedule, ...meta };
  if (!schedule) throw new Error(`A ${fields.type} needs a date and a start time`);
  return { ...fields, ...schedule, ...meta };
}

/**
 * Publishes an opportunity as the current user. Validates like a server would, and rejects
 * with OpportunityValidationError (carrying the field errors) when the input is invalid.
 * The local date and times are stored as UTC instants plus the zone (specs/product.md §16).
 */
export async function createOpportunity(input: OpportunityInput, now: Date = new Date()): Promise<OpportunityWithDetails> {
  const authorId = getCurrentUserId();
  const generation = getStoreGeneration();
  await simulateWrite();
  const normalized = normalize(input);
  const errors = validateOpportunityInput(normalized, now);
  if (Object.keys(errors).length > 0) {
    throw new OpportunityValidationError(errors);
  }
  const { eventDate, startTime, endTime, timeZone, ...fields } = normalized;
  // Validation guarantees a zone and a start time with every date, and a date for each dated type.
  const schedule =
    eventDate && startTime && timeZone
      ? {
          startsAt: zonedToUtc(eventDate, startTime, timeZone),
          ...(endTime ? { endsAt: zonedToUtc(eventDate, endTime, timeZone) } : {}),
          timeZone,
        }
      : undefined;
  if (getStoreGeneration() !== generation) {
    // The demo was reset during the save: this opportunity belongs to the data that was thrown away.
    throw new Error('The demo data was reset while publishing');
  }
  created += 1;
  const opportunity = toStoredOpportunity(fields, schedule, {
    id: `o-new-${Date.now().toString(36)}-${String(created)}`,
    authorId,
    createdAt: new Date().toISOString(),
  });
  store.opportunities.push(opportunity);
  saveStore();
  return toOpportunityWithDetails(opportunity);
}

/**
 * Responds to an opportunity (or takes the response back) as the current user. Idempotent.
 * Like the post writes, the store changes at once and is put back if the save fails.
 * You can't respond to your own opportunity.
 */
export async function setOpportunityInterest(
  id: string,
  interested: boolean,
): Promise<{ interested: boolean; count: number }> {
  const opportunity = findOpportunity(id);
  if (interested && opportunity.authorId === getCurrentUserId()) {
    await delay();
    throw new Error('You can’t respond to your own opportunity');
  }
  const { on, count } = await setMembership({
    key: `interest:${id}`,
    read: () => store.opportunityInterests,
    write: (rows) => (store.opportunityInterests = rows),
    isTarget: (interest) => interest.opportunityId === id,
    make: (userId) => ({ id: `oi-${id}-${userId}`, opportunityId: id, userId, createdAt: new Date().toISOString() }),
    on: interested,
  });
  return { interested: on, count };
}
