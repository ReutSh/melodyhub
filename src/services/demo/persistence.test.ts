import { afterEach, describe, expect, it, vi } from 'vitest';
import { MOCK_NOW } from '../../test/demo';
import { getCurrentUserId, getSessionVersion, resetDemoData, setCurrentUserId, subscribeToSession } from '../session';
import { getPostById, setPostLiked, setPostShared } from '../posts';
import { createOpportunity, respondToOpportunity, setOpportunitySaved } from '../opportunities';
import { DEFAULT_USER_ID, isStorageFull, store, switchDemoStorage } from '../store';
import { DEMO_STORAGE_KEY, memoryStorage, readSnapshot, type DemoStorage } from './persistence';
import { seedDemoData } from './seed';

// specs/stage-1.md §14.2: the demo is saved in the browser, survives a refresh, and Reset restores the seed.

/** Simulates a page load: the app reads whatever the storage holds. */
function reload(storage: DemoStorage, now = new Date()) {
  return switchDemoStorage(storage, now);
}

afterEach(() => {
  switchDemoStorage(memoryStorage(), MOCK_NOW);
});

describe('demo persistence', () => {
  it('seeds and saves on the first visit, then loads the same data on the next', () => {
    const storage = memoryStorage();
    expect(reload(storage, MOCK_NOW)).toBe(true);
    expect(readSnapshot(storage)).toMatchObject({ version: 3, seededAt: MOCK_NOW.toISOString(), currentUserId: DEFAULT_USER_ID });

    // A visit a week later keeps the original dates instead of re-seeding.
    const weekLater = new Date(MOCK_NOW.getTime() + 7 * 86_400_000);
    expect(reload(storage, weekLater)).toBe(false);
    expect(store.seededAt).toBe(MOCK_NOW.toISOString());
    expect(store.posts).toEqual(seedDemoData(MOCK_NOW).posts);
  });

  it('keeps likes, shares, responses and saves across a reload', async () => {
    const storage = memoryStorage();
    reload(storage, MOCK_NOW);
    // p6 has no like from Lena, p3 no share; o3 has no response from her.
    await setPostLiked('p6', true);
    await setPostShared('p3', true);
    await respondToOpportunity('o11', {}, new Date('2026-12-16T09:00:00.000Z'));
    await setOpportunitySaved('o12', true);

    reload(storage);
    expect((await getPostById('p6'))?.likedByCurrentUser).toBe(true);
    expect((await getPostById('p3'))?.sharedByCurrentUser).toBe(true);
    expect(store.participations.some((row) => row.opportunityId === 'o11' && row.userId === DEFAULT_USER_ID)).toBe(true);
    expect(store.savedItems.some((row) => row.opportunityId === 'o12' && row.userId === DEFAULT_USER_ID)).toBe(true);
  });

  it('re-seeds when the snapshot is unreadable, from another version, or names an unknown user', () => {
    const storage = memoryStorage();
    for (const bad of ['{not json', JSON.stringify({ version: 0 }), JSON.stringify({ version: 1, seededAt: 'x', currentUserId: 'u1', data: {} })]) {
      storage.setItem(DEMO_STORAGE_KEY, bad);
      expect(reload(storage, MOCK_NOW), bad).toBe(true);
    }
    const snapshot = readSnapshot(storage);
    if (!snapshot) throw new Error('no snapshot');
    storage.setItem(DEMO_STORAGE_KEY, JSON.stringify({ ...snapshot, currentUserId: 'u404' }));
    expect(reload(storage, MOCK_NOW)).toBe(true);
  });

  it('keeps working in memory, and reports it, when the browser refuses to save', async () => {
    const storage = memoryStorage();
    reload(storage, MOCK_NOW);
    vi.spyOn(storage, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    await setPostLiked('p6', true);
    expect(isStorageFull()).toBe(true);
    expect((await getPostById('p6'))?.likedByCurrentUser).toBe(true);

    vi.mocked(storage.setItem).mockRestore();
    await setPostLiked('p6', false);
    expect(isStorageFull()).toBe(false);
  });
});

describe('writes during a reset', () => {
  it('a like saved while the demo is reset doesn’t land in the new data, even when it fails', async () => {
    const pending = setPostLiked('p6', true);
    resetDemoData(MOCK_NOW);
    await pending;
    expect(store.likes.some((like) => like.postId === 'p6' && like.userId === DEFAULT_USER_ID)).toBe(false);
  });

  it('an opportunity published while the demo is reset is refused', async () => {
    const before = store.opportunities.length;
    const pending = createOpportunity(
      {
        type: 'collaboration',
        title: 'Co-writer for a folk album',
        description: 'Two songs, remote sessions, credits shared.',
        format: 'online',
        location: '',
        waitlistEnabled: false,
        musiciansNeeded: 1,
        roles: ['songwriting'],
        genres: ['folk'],
        compensation: { paid: false },
        contact: { method: 'message' },
      },
      MOCK_NOW,
    );
    resetDemoData(MOCK_NOW);
    await expect(pending).rejects.toThrow('reset');
    expect(store.opportunities).toHaveLength(before);
  });
});

describe('session', () => {
  it('switching user changes "me" everywhere, notifies, and is saved', async () => {
    const storage = memoryStorage();
    reload(storage, MOCK_NOW);
    const listener = vi.fn();
    const unsubscribe = subscribeToSession(listener);
    const version = getSessionVersion();

    // p1 is Lena's post; Marisol hasn't liked it.
    expect((await getPostById('p1'))?.likedByCurrentUser).toBe(false);
    setCurrentUserId('u11');
    expect(getCurrentUserId()).toBe('u11');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(getSessionVersion()).toBe(version + 1);
    await setPostLiked('p1', true);
    expect(store.likes.some((like) => like.postId === 'p1' && like.userId === 'u11')).toBe(true);

    reload(storage);
    expect(getCurrentUserId()).toBe('u11');
    unsubscribe();
  });

  it('refuses unknown users, and ignores switching to the current one', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeToSession(listener);
    expect(() => {
      setCurrentUserId('u404');
    }).toThrow('doesn’t exist');
    setCurrentUserId(DEFAULT_USER_ID);
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('Reset throws away every change, re-seeds from today, and goes back to Lena', async () => {
    const storage = memoryStorage();
    reload(storage, MOCK_NOW);
    setCurrentUserId('u11');
    await setPostLiked('p6', true);

    const today = new Date('2027-02-01T08:00:00.000Z');
    resetDemoData(today);
    expect(getCurrentUserId()).toBe(DEFAULT_USER_ID);
    expect(store.seededAt).toBe(today.toISOString());
    expect(store.likes).toEqual(seedDemoData(today).likes);
    expect(readSnapshot(storage)?.seededAt).toBe(today.toISOString());
  });
});
