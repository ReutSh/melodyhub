import type { Like } from '../types';

const MINUTE_MS = 60_000;

/** Who liked each post, and when the first like arrived. Authors never like their own posts. */
const likedBy: Readonly<Record<string, { firstAt: string; userIds: readonly string[] }>> = {
  p1: { firstAt: '2026-12-15T09:40:00.000Z', userIds: ['u2', 'u3', 'u5', 'u6', 'u7'] },
  p2: { firstAt: '2026-12-13T16:30:00.000Z', userIds: ['u1', 'u6', 'u7'] },
  p3: { firstAt: '2026-12-13T00:05:00.000Z', userIds: ['u1', 'u3', 'u4', 'u7'] },
  p4: { firstAt: '2026-12-11T10:40:00.000Z', userIds: ['u2', 'u7'] },
  p5: { firstAt: '2026-12-10T08:30:00.000Z', userIds: ['u1', 'u3', 'u6'] },
  p6: { firstAt: '2026-12-09T17:20:00.000Z', userIds: ['u3'] },
  p7: { firstAt: '2026-12-08T22:55:00.000Z', userIds: ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'] },
  p8: { firstAt: '2026-12-07T12:40:00.000Z', userIds: ['u5', 'u6'] },
  p9: { firstAt: '2026-12-06T20:10:00.000Z', userIds: ['u3'] },
  p10: { firstAt: '2026-12-05T21:00:00.000Z', userIds: ['u1', 'u5', 'u6', 'u7'] },
  p11: { firstAt: '2026-12-04T14:30:00.000Z', userIds: ['u2', 'u7'] },
  p12: { firstAt: '2026-12-03T10:00:00.000Z', userIds: ['u1', 'u3', 'u5'] },
  p13: { firstAt: '2026-12-01T18:30:00.000Z', userIds: ['u4'] },
  p14: { firstAt: '2026-11-30T16:00:00.000Z', userIds: ['u2', 'u6'] },
  p15: { firstAt: '2026-11-28T08:00:00.000Z', userIds: ['u1', 'u3'] },
  p16: { firstAt: '2026-11-26T19:30:00.000Z', userIds: ['u1', 'u2', 'u3', 'u4', 'u6'] },
  p17: { firstAt: '2026-12-14T12:20:00.000Z', userIds: ['u1', 'u5', 'u9'] },
  p18: { firstAt: '2026-12-11T20:30:00.000Z', userIds: ['u4', 'u7', 'u8'] },
};

export const likes: readonly Like[] = Object.entries(likedBy).flatMap(([postId, { firstAt, userIds }]) =>
  userIds.map((userId, index) => ({
    id: `l-${postId}-${userId}`,
    postId,
    userId,
    createdAt: new Date(Date.parse(firstAt) + index * 37 * MINUTE_MS).toISOString(),
  })),
);
