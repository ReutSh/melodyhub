import type { Share } from '../types';

/**
 * Shares exist only on posts that can be shared (specs/product.md §8):
 * - p2, p10 (author u3) and p15 (author u5) inherit allowSharing: false → no shares.
 * - p5 (author u5) overrides with 'allow' → shareable.
 * - p14 (author u1) overrides with 'deny' → no shares.
 */
export const shares: readonly Share[] = [
  { id: 's1', postId: 'p1', userId: 'u2', caption: 'Lena’s trio never misses.', createdAt: '2026-12-15T10:05:00.000Z' },
  { id: 's2', postId: 'p1', userId: 'u6', createdAt: '2026-12-15T12:00:00.000Z' },
  { id: 's3', postId: 'p3', userId: 'u7', caption: 'Vocalists, Kofi needs you 👀', createdAt: '2026-12-13T09:30:00.000Z' },
  { id: 's4', postId: 'p5', userId: 'u1', createdAt: '2026-12-10T10:00:00.000Z' },
  { id: 's5', postId: 'p7', userId: 'u3', caption: 'Best gig of the year, no contest.', createdAt: '2026-12-09T12:40:00.000Z' },
  { id: 's6', postId: 'p7', userId: 'u4', createdAt: '2026-12-09T15:00:00.000Z' },
  { id: 's7', postId: 'p7', userId: 'u2', createdAt: '2026-12-09T18:20:00.000Z' },
  { id: 's8', postId: 'p12', userId: 'u3', caption: 'The clearest Travis picking lesson I’ve found.', createdAt: '2026-12-03T11:20:00.000Z' },
  { id: 's9', postId: 'p16', userId: 'u2', createdAt: '2026-11-26T21:00:00.000Z' },
  { id: 's10', postId: 'p16', userId: 'u4', caption: 'New Velvet Static single!', createdAt: '2026-11-27T08:00:00.000Z' },
];
