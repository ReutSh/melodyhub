import type { DemoClock } from '../services/demo/clock';
import type { Connection } from '../types';

/**
 * Who is connected to whom (specs/stage-1.md §14.8), read-only in Stage 1.
 * Lena (u1) is connected to u2, u3, u5, u7 and u11, but not u6, who sends her a message request,
 * nor u4, who only accepts messages from connections.
 */
const PAIRS: readonly (readonly [string, string, number])[] = [
  ['u1', 'u2', 310],
  ['u1', 'u3', 240],
  ['u1', 'u5', 400],
  ['u1', 'u7', 120],
  ['u1', 'u11', 60],
  ['u11', 'u7', 90],
  ['u11', 'u4', 150],
  ['u2', 'u3', 200],
  ['u2', 'u7', 180],
  ['u5', 'u8', 75],
];

export function buildConnections(t: DemoClock): Connection[] {
  return PAIRS.map(([followerId, followeeId, days]) => ({
    id: `cn-${followerId}-${followeeId}`,
    followerId,
    followeeId,
    status: 'connected',
    createdAt: t.ago({ days }),
  }));
}
