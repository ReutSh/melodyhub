import { useSyncExternalStore } from 'react';
import { getCurrentUserId, subscribeToSession } from '../services';

/** The current user's id; re-renders when the demo tools switch user (specs/stage-1.md §14.2). */
export function useCurrentUserId(): string {
  return useSyncExternalStore(subscribeToSession, getCurrentUserId);
}
