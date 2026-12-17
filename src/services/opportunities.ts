import { users } from '../mocks/users';
import type { Opportunity, OpportunityInput, OpportunityInterest, OpportunityWithDetails, User } from '../types';
import { todayLocal } from '../utils/opportunity';
import { OpportunityValidationError, validateOpportunityInput } from '../utils/opportunityValidation';
import { delay, simulateWrite } from './delay';
import { store } from './store';
import { CURRENT_USER_ID } from './users';

const byNewest = (a: Opportunity, b: Opportunity): number => Date.parse(b.createdAt) - Date.parse(a.createdAt);

function findUser(userId: string): User {
  const user = users.find((candidate) => candidate.id === userId);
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
    interestedByCurrentUser: interests.some((interest) => interest.userId === CURRENT_USER_ID),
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

/** Trims text, and sets what the type decides: a replacement's roles, a jam's (unpaid) compensation. */
function normalize(input: OpportunityInput): OpportunityInput {
  const common = {
    ...input,
    title: input.title.trim(),
    description: input.description.trim(),
    location: input.location.trim(),
    roles: input.roles.map((role) => role.trim()).filter(Boolean),
  };
  switch (common.type) {
    case 'replacement': {
      const replacedRole = common.replacedRole.trim();
      return { ...common, replacedRole, roles: [replacedRole], originalGigDetails: common.originalGigDetails.trim() };
    }
    case 'jam':
      return { ...common, genres: common.genres.map((genre) => genre.trim()).filter(Boolean), compensation: { paid: false } };
    case 'collaboration':
      return { ...common, genres: common.genres.map((genre) => genre.trim()).filter(Boolean) };
    case 'gig':
      return common;
  }
}

/**
 * Publishes an opportunity as the current user. Validates like a server would, and rejects
 * with OpportunityValidationError (carrying the field errors) when the input is invalid.
 */
export async function createOpportunity(input: OpportunityInput, today = todayLocal()): Promise<OpportunityWithDetails> {
  await simulateWrite();
  const normalized = normalize(input);
  const errors = validateOpportunityInput(normalized, today);
  if (Object.keys(errors).length > 0) {
    throw new OpportunityValidationError(errors);
  }
  created += 1;
  const opportunity: Opportunity = {
    ...normalized,
    id: `o-new-${Date.now().toString(36)}-${String(created)}`,
    authorId: CURRENT_USER_ID,
    createdAt: new Date().toISOString(),
  };
  store.opportunities.push(opportunity);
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
  if (interested && opportunity.authorId === CURRENT_USER_ID) {
    await delay();
    throw new Error('You can’t respond to your own opportunity');
  }
  const mine = (interest: OpportunityInterest) => interest.opportunityId === id && interest.userId === CURRENT_USER_ID;
  const wasInterested = store.opportunityInterests.some(mine);
  const apply = (on: boolean) => {
    store.opportunityInterests = store.opportunityInterests.filter((interest) => !mine(interest));
    if (on) {
      store.opportunityInterests.push({
        id: `oi-${id}-${CURRENT_USER_ID}`,
        opportunityId: id,
        userId: CURRENT_USER_ID,
        createdAt: new Date().toISOString(),
      });
    }
  };
  apply(interested);
  try {
    await simulateWrite();
  } catch (error) {
    apply(wasInterested);
    throw error;
  }
  return { interested, count: store.opportunityInterests.filter((interest) => interest.opportunityId === id).length };
}
