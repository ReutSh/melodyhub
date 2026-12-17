import type { OpportunityInterest } from '../types';

/** Who responded to which opportunity. Authors never respond to their own. */
export const opportunityInterests: readonly OpportunityInterest[] = [
  { id: 'oi1', opportunityId: 'o1', userId: 'u2', createdAt: '2026-12-14T19:10:00.000Z' },
  { id: 'oi2', opportunityId: 'o1', userId: 'u4', createdAt: '2026-12-14T20:30:00.000Z' },
  { id: 'oi3', opportunityId: 'o3', userId: 'u3', createdAt: '2026-12-14T08:00:00.000Z' },
  { id: 'oi4', opportunityId: 'o5', userId: 'u2', createdAt: '2026-12-12T10:00:00.000Z' },
  { id: 'oi5', opportunityId: 'o5', userId: 'u7', createdAt: '2026-12-12T11:20:00.000Z' },
  { id: 'oi6', opportunityId: 'o5', userId: 'u1', createdAt: '2026-12-13T09:00:00.000Z' },
  { id: 'oi7', opportunityId: 'o6', userId: 'u8', createdAt: '2026-12-06T12:00:00.000Z' },
  { id: 'oi8', opportunityId: 'o7', userId: 'u4', createdAt: '2026-12-15T09:00:00.000Z' },
  { id: 'oi9', opportunityId: 'o9', userId: 'u8', createdAt: '2026-12-09T15:00:00.000Z' },
  { id: 'oi10', opportunityId: 'o9', userId: 'u5', createdAt: '2026-12-10T10:00:00.000Z' },
];
