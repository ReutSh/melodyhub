import { DEMO_DATA_VERSION, memoryStorage, readSnapshot, writeSnapshot, type DemoStorage } from './demo/persistence';
import { seedDemoData, type DemoData } from './demo/seed';

/** Lena Park, the musician persona: who "me" is in a fresh demo (specs/stage-1.md §14.2). */
export const DEFAULT_USER_ID = 'u1';

export interface StoreState extends DemoData {
  /** When the data was generated. */
  seededAt: string;
  currentUserId: string;
}

/**
 * Unit tests use an in-memory adapter, so they never share state through the browser
 * (specs/stage-1.md §14.2). The app uses localStorage when the browser allows it.
 */
function defaultStorage(): DemoStorage {
  if (import.meta.env.MODE === 'test') return memoryStorage();
  try {
    return window.localStorage;
  } catch {
    return memoryStorage();
  }
}

let storage: DemoStorage = defaultStorage();
/** Bumped whenever the store is replaced, so writes started before can tell they're stale. */
let generation = 0;
let storageFull = false;
const storageListeners = new Set<() => void>();

function fresh(now: Date): StoreState {
  return { ...seedDemoData(now), seededAt: now.toISOString(), currentUserId: DEFAULT_USER_ID };
}

/** The saved demo if there is a valid one, otherwise a new one seeded from `now`. */
function loadOrSeed(now: Date): { state: StoreState; seeded: boolean } {
  const snapshot = readSnapshot(storage);
  if (snapshot) {
    return { state: { ...snapshot.data, seededAt: snapshot.seededAt, currentUserId: snapshot.currentUserId }, seeded: false };
  }
  return { state: fresh(now), seeded: true };
}

/**
 * The demo's "database": everything users can see and change in Stage 1. It's loaded from the
 * browser at start-up, or seeded from today, and saved after every change (saveStore).
 * Stage 2 replaces it with API calls behind the same service functions.
 */
export const store: StoreState = loadOrSeed(new Date()).state;

/**
 * Saves the whole store. On failure the demo keeps working in memory, and isStorageFull() turns true.
 * Returns whether it was saved, so a write that must be kept (a photo) can be undone instead.
 */
export function saveStore(): boolean {
  const { seededAt, currentUserId, ...data } = store;
  const saved = writeSnapshot(storage, { version: DEMO_DATA_VERSION, seededAt, currentUserId, data });
  if (storageFull === saved) {
    storageFull = !saved;
    storageListeners.forEach((listener) => {
      listener();
    });
  }
  return saved;
}

// A new seed is saved at once, so its dates stay fixed across reloads.
if (readSnapshot(storage) === null) saveStore();

/** True after the browser refused to save (usually because its storage is full). */
export function isStorageFull(): boolean {
  return storageFull;
}

export function subscribeToStorageStatus(listener: () => void): () => void {
  storageListeners.add(listener);
  return () => storageListeners.delete(listener);
}

/** Which copy of the data the store holds; changes on every reset or storage switch. */
export function getStoreGeneration(): number {
  return generation;
}

/** Replaces the store with a fresh seed from `now`, as Lena, and saves it. */
export function resetStore(now: Date = new Date()): void {
  generation += 1;
  Object.assign(store, fresh(now));
  saveStore();
}

/**
 * For tests: switches to another storage adapter and loads from it (or seeds from `now` and saves).
 * Returns whether it had to seed.
 */
export function switchDemoStorage(adapter: DemoStorage, now: Date = new Date()): boolean {
  storage = adapter;
  generation += 1;
  const { state, seeded } = loadOrSeed(now);
  Object.assign(store, state);
  if (seeded) saveStore();
  return seeded;
}
