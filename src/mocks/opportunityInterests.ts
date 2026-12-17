import type { DemoClock } from '../services/demo/clock';
import type { OpportunityInterest } from '../types';

/** Who responded to which opportunity. Authors never respond to their own. */
export function buildOpportunityInterests(t: DemoClock): OpportunityInterest[] {
  return [
    { id: 'oi1', opportunityId: 'o1', userId: 'u2', createdAt: t.ago({ days: 1, hours: 13, minutes: 50 }) },
    { id: 'oi2', opportunityId: 'o1', userId: 'u4', createdAt: t.ago({ days: 1, hours: 12, minutes: 30 }) },
    { id: 'oi3', opportunityId: 'o3', userId: 'u3', createdAt: t.ago({ days: 2, hours: 1 }) },
    { id: 'oi4', opportunityId: 'o5', userId: 'u2', createdAt: t.ago({ days: 3, hours: 23 }) },
    { id: 'oi5', opportunityId: 'o5', userId: 'u7', createdAt: t.ago({ days: 3, hours: 21, minutes: 40 }) },
    { id: 'oi6', opportunityId: 'o5', userId: 'u1', createdAt: t.ago({ days: 3 }) },
    { id: 'oi7', opportunityId: 'o6', userId: 'u8', createdAt: t.ago({ days: 9, hours: 21 }) },
    { id: 'oi8', opportunityId: 'o7', userId: 'u4', createdAt: t.ago({ days: 1 }) },
    { id: 'oi9', opportunityId: 'o9', userId: 'u8', createdAt: t.ago({ days: 6, hours: 18 }) },
    { id: 'oi10', opportunityId: 'o9', userId: 'u5', createdAt: t.ago({ days: 5, hours: 23 }) },
  ];
}
