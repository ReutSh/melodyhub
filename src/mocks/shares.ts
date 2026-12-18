import type { DemoClock } from '../services/demo/clock';
import type { Share } from '../types';

/**
 * Shares exist only on posts that can be shared (specs/product.md §8):
 * - p2, p10 (author u3) and p15 (author u5) inherit allowSharing: false → no shares.
 * - p5 (author u5) overrides with 'allow' → shareable.
 * - p14 (author u1) overrides with 'deny' → no shares.
 */
export function buildShares(t: DemoClock): Share[] {
  return [
    { id: 's1', postId: 'p1', userId: 'u2', caption: 'Lena’s trio never misses.', createdAt: t.ago({ hours: 22, minutes: 55 }) },
    { id: 's2', postId: 'p1', userId: 'u6', createdAt: t.ago({ hours: 21 }) },
    { id: 's3', postId: 'p3', userId: 'u7', caption: 'Vocalists, Kofi needs you 👀', createdAt: t.ago({ days: 2, hours: 23, minutes: 30 }) },
    { id: 's4', postId: 'p5', userId: 'u1', createdAt: t.ago({ days: 5, hours: 23 }) },
    { id: 's5', postId: 'p7', userId: 'u3', caption: 'Best gig of the year, no contest.', createdAt: t.ago({ days: 6, hours: 20, minutes: 20 }) },
    { id: 's6', postId: 'p7', userId: 'u4', createdAt: t.ago({ days: 6, hours: 18 }) },
    { id: 's7', postId: 'p7', userId: 'u2', createdAt: t.ago({ days: 6, hours: 14, minutes: 40 }) },
    { id: 's8', postId: 'p12', userId: 'u3', caption: 'The clearest Travis picking lesson I’ve found.', createdAt: t.ago({ days: 12, hours: 21, minutes: 40 }) },
    { id: 's9', postId: 'p16', userId: 'u2', createdAt: t.ago({ days: 19, hours: 12 }) },
    { id: 's10', postId: 'p16', userId: 'u4', caption: 'New Velvet Static single!', createdAt: t.ago({ days: 19, hours: 1 }) },
  ];
}
