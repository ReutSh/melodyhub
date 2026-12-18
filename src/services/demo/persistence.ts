import { DEMO_DATA_KEYS, type DemoData } from './seed';

/**
 * Where the demo is saved (specs/stage-1.md §14.2). Bump the version when DemoData changes shape:
 * an older snapshot then re-seeds. 2: messaging, calls, blocks and reports.
 */
export const DEMO_STORAGE_KEY = 'melodyhub:demo:v1';
export const DEMO_DATA_VERSION = 3;

export interface DemoSnapshot {
  version: typeof DEMO_DATA_VERSION;
  /** When the data was generated: the "now" its relative dates were measured from. */
  seededAt: string;
  currentUserId: string;
  data: DemoData;
}

/** The part of the Web Storage API the demo uses, so tests can pass an in-memory one. */
export type DemoStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function memoryStorage(): DemoStorage {
  const items = new Map<string, string>();
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      items.set(key, value);
    },
    removeItem: (key) => {
      items.delete(key);
    },
  };
}

function isSnapshot(value: unknown): value is DemoSnapshot {
  if (typeof value !== 'object' || value === null) return false;
  // Read as unknown: the stored JSON may be anything.
  const snapshot = value as Partial<Record<keyof DemoSnapshot, unknown>>;
  const data = snapshot.data as Partial<Record<keyof DemoData, unknown>> | null | undefined;
  return (
    snapshot.version === DEMO_DATA_VERSION &&
    typeof snapshot.seededAt === 'string' &&
    !Number.isNaN(Date.parse(snapshot.seededAt)) &&
    typeof snapshot.currentUserId === 'string' &&
    typeof data === 'object' &&
    data !== null &&
    DEMO_DATA_KEYS.every((key) => Array.isArray(data[key])) &&
    (data.users as { id?: unknown }[]).some((user) => user.id === snapshot.currentUserId)
  );
}

/** The saved snapshot, or null when it's missing, unreadable, or from another version. */
export function readSnapshot(storage: DemoStorage): DemoSnapshot | null {
  try {
    const raw = storage.getItem(DEMO_STORAGE_KEY);
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    return isSnapshot(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Saves the snapshot. Returns false when the browser refuses (storage full, or storage disabled). */
export function writeSnapshot(storage: DemoStorage, snapshot: DemoSnapshot): boolean {
  try {
    storage.setItem(DEMO_STORAGE_KEY, JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}
