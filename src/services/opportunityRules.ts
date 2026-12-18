import type { Opportunity, OpportunityStatus, Participation } from '../types';
import { participationKindFor, spotsTotal } from '../utils/opportunity';

export interface NextOpportunityState {
  status: OpportunityStatus;
  /** Waitlisted registrations and RSVPs to confirm, first come first served. */
  promotions: Participation[];
}

/**
 * The automatic status rules (specs/stage-1.md §14.5, product §13.3), applied after every change.
 * - A status the organizer set (Mark as full, Postpone, Cancel) comes back unchanged, with no promotions.
 * - Otherwise, when spots open, waitlisted registrations and RSVPs are promoted in the order they
 *   joined. Applications aren't: the organizer chooses who to confirm.
 * - Then the status is full (or waitlist, when the waitlist is on) once confirmed people fill the
 *   spots, and open before that.
 * Pure: it reads only its arguments.
 */
export function nextOpportunityState(opportunity: Opportunity, participations: readonly Participation[]): NextOpportunityState {
  if (opportunity.statusSource === 'organizer') return { status: opportunity.status, promotions: [] };
  const mine = participations.filter((p) => p.opportunityId === opportunity.id);
  const total = spotsTotal(opportunity);
  const confirmed = mine.filter((p) => p.status === 'confirmed').length;

  let promotions: Participation[] = [];
  if (participationKindFor(opportunity) !== 'application') {
    const free = total === null ? Number.POSITIVE_INFINITY : Math.max(0, total - confirmed);
    promotions = mine
      .filter((p) => p.status === 'waitlisted')
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .slice(0, free);
  }

  const filled = total !== null && confirmed + promotions.length >= total;
  let status: OpportunityStatus = 'open';
  if (filled) status = opportunity.waitlistEnabled ? 'waitlist' : 'full';
  return { status, promotions };
}
