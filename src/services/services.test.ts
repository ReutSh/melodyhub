import { describe, expect, it } from 'vitest';
import {
  CURRENT_USER_ID,
  FEED_COMMENT_PREVIEW,
  getCurrentUser,
  getFeed,
  getPostById,
  getPostsByUser,
  getUserById,
  getUserMedia,
} from '.';
import { postsOf } from '../test/feed';

const isNewestFirst = (dates: string[]) => dates.every((date, i) => i === 0 || (dates[i - 1] ?? '') >= date);

function first<T>(list: T[]): T {
  const [item] = list;
  if (item === undefined) throw new Error('empty list');
  return item;
}

describe('post services', () => {
  it('getFeed returns every post newest first, each with up to 2 comments', async () => {
    const feed = postsOf(await getFeed());
    expect(feed.length).toBeGreaterThanOrEqual(15);
    expect(isNewestFirst(feed.map((post) => post.createdAt))).toBe(true);
    for (const post of feed) {
      expect(post.comments.length).toBeLessThanOrEqual(FEED_COMMENT_PREVIEW);
      expect(post.author.id).toBe(post.authorId);
    }
  });

  it('returns deep copies, so callers cannot change the mock data', async () => {
    const changed = first(postsOf(await getFeed()));
    changed.author.name = 'Changed';
    changed.comments.length = 0;
    const fresh = first(postsOf(await getFeed()));
    expect(fresh.author.name).not.toBe('Changed');
    expect(fresh.comments.length).toBeGreaterThan(0);
  });

  it('getPostById returns all comments oldest first, or null', async () => {
    const post = await getPostById('p1');
    expect(post?.comments).toHaveLength(post?.commentCount ?? -1);
    const dates = post?.comments.map((comment) => comment.createdAt) ?? [];
    expect([...dates].sort()).toEqual(dates);
    expect(await getPostById('9999')).toBeNull();
  });

  it('computes canShare from the post override and the author', async () => {
    const feed = postsOf(await getFeed());
    const byId = new Map(feed.map((post) => [post.id, post]));
    expect(byId.get('p1')?.canShare).toBe(true); // inherit, author allows
    expect(byId.get('p2')?.canShare).toBe(false); // inherit, author doesn't
    expect(byId.get('p5')?.canShare).toBe(true); // 'allow' override
    expect(byId.get('p14')?.canShare).toBe(false); // 'deny' override
  });

  it("getPostsByUser returns only that user's posts, newest first", async () => {
    const posts = await getPostsByUser('u1');
    expect(posts.length).toBeGreaterThan(0);
    expect(posts.every((post) => post.authorId === 'u1')).toBe(true);
    expect(isNewestFirst(posts.map((post) => post.createdAt))).toBe(true);
    expect(await getPostsByUser('9999')).toEqual([]);
  });

  it("getUserMedia returns the media from the user's posts", async () => {
    const media = await getUserMedia('u5');
    expect(media.length).toBe(4);
    expect(await getUserMedia('9999')).toEqual([]);
  });
});

describe('user services', () => {
  it('getUserById returns the user or null', async () => {
    expect((await getUserById('u5'))?.name).toBe('Aiko Tanaka');
    expect(await getUserById('9999')).toBeNull();
  });

  it('getCurrentUser returns the mock signed-in user', async () => {
    expect((await getCurrentUser()).id).toBe(CURRENT_USER_ID);
  });
});
