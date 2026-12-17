import type { DemoClock } from '../services/demo/clock';
import type { Like } from '../types';

const MINUTE_MS = 60_000;

/** Who liked each post, and when the first like arrived. Authors never like their own posts. */
export function buildLikes(t: DemoClock): Like[] {
  const likedBy: Readonly<Record<string, { firstAt: string; userIds: readonly string[] }>> = {
    p1: { firstAt: t.ago({ hours: 23, minutes: 20 }), userIds: ['u2', 'u3', 'u5', 'u6', 'u7'] },
    p2: { firstAt: t.ago({ days: 2, hours: 16, minutes: 30 }), userIds: ['u1', 'u6', 'u7'] },
    p3: { firstAt: t.ago({ days: 3, hours: 8, minutes: 55 }), userIds: ['u1', 'u3', 'u4', 'u7'] },
    p4: { firstAt: t.ago({ days: 4, hours: 22, minutes: 20 }), userIds: ['u2', 'u7'] },
    p5: { firstAt: t.ago({ days: 6, minutes: 30 }), userIds: ['u1', 'u3', 'u6'] },
    p6: { firstAt: t.ago({ days: 6, hours: 15, minutes: 40 }), userIds: ['u3'] },
    p7: { firstAt: t.ago({ days: 7, hours: 10, minutes: 5 }), userIds: ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'] },
    p8: { firstAt: t.ago({ days: 8, hours: 20, minutes: 20 }), userIds: ['u5', 'u6'] },
    p9: { firstAt: t.ago({ days: 9, hours: 12, minutes: 50 }), userIds: ['u3'] },
    p10: { firstAt: t.ago({ days: 10, hours: 12 }), userIds: ['u1', 'u5', 'u6', 'u7'] },
    p11: { firstAt: t.ago({ days: 11, hours: 18, minutes: 30 }), userIds: ['u2', 'u7'] },
    p12: { firstAt: t.ago({ days: 12, hours: 23 }), userIds: ['u1', 'u3', 'u5'] },
    p13: { firstAt: t.ago({ days: 14, hours: 14, minutes: 30 }), userIds: ['u4'] },
    p14: { firstAt: t.ago({ days: 15, hours: 17 }), userIds: ['u2', 'u6'] },
    p15: { firstAt: t.ago({ days: 18, hours: 1 }), userIds: ['u1', 'u3'] },
    p16: { firstAt: t.ago({ days: 19, hours: 13, minutes: 30 }), userIds: ['u1', 'u2', 'u3', 'u4', 'u6'] },
    p17: { firstAt: t.ago({ days: 1, hours: 20, minutes: 40 }), userIds: ['u1', 'u5', 'u9'] },
    p18: { firstAt: t.ago({ days: 4, hours: 12, minutes: 30 }), userIds: ['u4', 'u7', 'u8'] },
  };

  return Object.entries(likedBy).flatMap(([postId, { firstAt, userIds }]) =>
    userIds.map((userId, index) => ({
      id: `l-${postId}-${userId}`,
      postId,
      userId,
      createdAt: new Date(Date.parse(firstAt) + index * 37 * MINUTE_MS).toISOString(),
    })),
  );
}
