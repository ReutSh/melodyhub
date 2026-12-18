import type { User } from '../types';
import { delay } from './delay';
import { resetStore, saveStore, store } from './store';

/**
 * Who "me" is (specs/stage-1.md §14.2). In Stage 1 it's a demo persona that the demo tools switch;
 * in Stage 2 this module reads the signed-in user instead.
 */

const listeners = new Set<() => void>();
/** Changes whenever "me" or the demo data is replaced, so the app can re-mount its screens. */
let sessionVersion = 0;

function emit(): void {
  sessionVersion += 1;
  listeners.forEach((listener) => {
    listener();
  });
}

export function getCurrentUserId(): string {
  return store.currentUserId;
}

export async function getCurrentUser(): Promise<User> {
  await delay();
  const user = store.users.find((candidate) => candidate.id === store.currentUserId);
  if (!user) throw new Error(`Current user ${store.currentUserId} is missing from the mock data`);
  return structuredClone(user);
}

/** Dev only: views the demo as another user. Saved, so it survives a refresh. */
export function setCurrentUserId(userId: string): void {
  if (!store.users.some((user) => user.id === userId)) throw new Error(`User ${userId} doesn’t exist`);
  if (userId === store.currentUserId) return;
  store.currentUserId = userId;
  saveStore();
  emit();
}

/** Dev only: throws away every change, re-seeds from today, and goes back to Lena. */
export function resetDemoData(now: Date = new Date()): void {
  resetStore(now);
  emit();
}

/** Notifies when the current user changes or the demo data is reset. Returns the unsubscribe function. */
export function subscribeToSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** A number that changes on every session change: a key for re-mounting the screens. */
export function getSessionVersion(): number {
  return sessionVersion;
}

/** When the demo data was generated, for the demo tools. */
export function getSeededAt(): string {
  return store.seededAt;
}
