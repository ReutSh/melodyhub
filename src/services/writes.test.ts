import { afterEach, describe, expect, it, vi } from 'vitest';
import * as delayModule from './delay';
import { CURRENT_USER_ID, getFeed, getPostById, setPostLiked, setPostShared } from '.';
import { postsOf } from '../test/feed';
import { resetStore, store } from './store';

async function post(id: string) {
  const found = await getPostById(id);
  if (!found) throw new Error(`missing ${id}`);
  return found;
}

describe('write services', () => {
  afterEach(() => {
    resetStore();
  });

  it('setPostLiked adds the current user’s like and returns the new total', async () => {
    const before = await post('p6'); // Lena (u1) hasn't liked p6
    expect(before.likedByCurrentUser).toBe(false);
    await expect(setPostLiked('p6', true)).resolves.toEqual({ liked: true, count: before.likeCount + 1 });
    const after = await post('p6');
    expect(after).toMatchObject({ likedByCurrentUser: true, likeCount: before.likeCount + 1 });
  });

  it('setPostLiked is idempotent, and unliking removes only the current user’s like', async () => {
    const { likeCount } = await post('p6');
    await setPostLiked('p6', true);
    await setPostLiked('p6', true);
    expect((await post('p6')).likeCount).toBe(likeCount + 1);
    await expect(setPostLiked('p6', false)).resolves.toEqual({ liked: false, count: likeCount });
    await setPostLiked('p6', false);
    expect(store.likes.filter((like) => like.postId === 'p6')).toHaveLength(likeCount);
  });

  it('the feed reflects saved changes, so counts stay in sync across screens', async () => {
    await setPostLiked('p6', true);
    const inFeed = postsOf(await getFeed()).find((candidate) => candidate.id === 'p6');
    expect(inFeed?.likedByCurrentUser).toBe(true);
    expect(inFeed?.likeCount).toBe((await post('p6')).likeCount);
  });

  it('setPostShared shares and unshares a shareable post', async () => {
    const before = await post('p1');
    expect(before.sharedByCurrentUser).toBe(false);
    await expect(setPostShared('p1', true)).resolves.toEqual({ shared: true, count: before.shareCount + 1 });
    expect((await post('p1')).sharedByCurrentUser).toBe(true);
    await expect(setPostShared('p1', false)).resolves.toEqual({ shared: false, count: before.shareCount });
  });

  it.each(['p2', 'p14'])('setPostShared rejects sharing %s, which can’t be shared, and saves nothing', async (id) => {
    const { shareCount } = await post(id);
    await expect(setPostShared(id, true)).rejects.toThrow(/disabled sharing/);
    expect((await post(id)).shareCount).toBe(shareCount);
  });

  it('rejects unknown posts', async () => {
    await expect(setPostLiked('nope', true)).rejects.toThrow();
    await expect(setPostShared('nope', true)).rejects.toThrow();
  });

  it('a page opened while a like is saving already sees it', async () => {
    let finish: () => void = () => undefined;
    vi.spyOn(delayModule, 'simulateWrite').mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const saving = setPostLiked('p6', true);
    expect((await post('p6')).likedByCurrentUser).toBe(true);
    finish();
    await saving;
  });

  it('a failed save puts the store back', async () => {
    const { likeCount } = await post('p6');
    vi.spyOn(delayModule, 'simulateWrite').mockRejectedValue(new Error('offline'));
    await expect(setPostLiked('p6', true)).rejects.toThrow('offline');
    expect(await post('p6')).toMatchObject({ likedByCurrentUser: false, likeCount });
    await expect(setPostShared('p1', true)).rejects.toThrow('offline');
    expect((await post('p1')).sharedByCurrentUser).toBe(false);
  });

  it('removing your own share is allowed even when sharing is off', async () => {
    store.shares.push({ id: 's-x', postId: 'p2', userId: CURRENT_USER_ID, createdAt: '2026-12-16T10:00:00.000Z' });
    await expect(setPostShared('p2', false)).resolves.toMatchObject({ shared: false });
  });

  it('records changes as the current user', async () => {
    await setPostLiked('p6', true);
    expect(store.likes.some((like) => like.postId === 'p6' && like.userId === CURRENT_USER_ID)).toBe(true);
  });
});
