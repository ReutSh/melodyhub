import { simulateWrite } from './delay';
import { getCurrentUserId } from './session';
import { getStoreGeneration, saveStore } from './store';

interface MembershipRow {
  userId: string;
}

interface Tracker {
  /** The state the "server" last confirmed, used to roll back. */
  confirmed: boolean;
  /** The newest write; only it may roll the store back. */
  latest: number;
  pending: number;
}

/** Writes in flight, per membership (e.g. "like:p6"). Cleared when none are pending. */
const trackers = new Map<string, Tracker>();
let nextWrite = 0;

export interface SetMembershipOptions<T extends MembershipRow> {
  /** Identifies the membership across calls, e.g. `like:${postId}`. */
  key: string;
  read: () => T[];
  write: (rows: T[]) => void;
  /** Whether a row belongs to the target (post or opportunity), whoever wrote it. */
  isTarget: (row: T) => boolean;
  /** Builds the current user's row. */
  make: (userId: string) => T;
  on: boolean;
}

/**
 * Sets whether the current user has a row (a like, share or response) on a target, optimistically:
 * the store changes at once, so a screen opened next already sees it (specs/stage-1-improvements.md §7).
 * Every change is saved to the browser (specs/stage-1.md §14.2). The user is fixed when the write
 * starts, so switching user in the demo tools mid-write can't move the row to someone else.
 *
 * Overlapping writes on the same target are safe. A failed write rolls back only if no newer write
 * started since, and then to the last confirmed state, not to what it saw when it began. Resolves with
 * the state in the store once the write settles, and the target's total.
 */
export async function setMembership<T extends MembershipRow>(options: SetMembershipOptions<T>): Promise<{ on: boolean; count: number }> {
  const { key, read, write, isTarget, make } = options;
  const userId = getCurrentUserId();
  // A reset during the save replaces the data: the write must not land in the new copy.
  const generation = getStoreGeneration();
  const stale = () => getStoreGeneration() !== generation;
  const mine = (row: T) => isTarget(row) && row.userId === userId;
  const apply = (on: boolean) => {
    const others = read().filter((row) => !mine(row));
    write(on ? [...others, make(userId)] : others);
    saveStore();
  };

  // Per user: two users' writes on one target are separate memberships.
  const trackerKey = `${key}:${userId}:${String(generation)}`;
  const tracker = trackers.get(trackerKey) ?? { confirmed: read().some(mine), latest: 0, pending: 0 };
  nextWrite += 1;
  const id = nextWrite;
  tracker.latest = id;
  tracker.pending += 1;
  trackers.set(trackerKey, tracker);
  apply(options.on);

  try {
    await simulateWrite();
    tracker.confirmed = options.on;
  } catch (error) {
    if (tracker.latest === id && !stale()) apply(tracker.confirmed);
    throw error;
  } finally {
    tracker.pending -= 1;
    if (tracker.pending === 0) trackers.delete(trackerKey);
  }
  return { on: read().some(mine), count: read().filter(isTarget).length };
}
