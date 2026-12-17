import { describe, expect, it } from 'vitest';
import { comments } from './comments';
import { likes } from './likes';
import { mediaAttachments } from './media';
import { posts } from './posts';
import { shares } from './shares';
import { users } from './users';

// Quantity and consistency requirements from specs/stage-1.md §6.
describe('mock data', () => {
  const ids = (list: readonly { id: string }[]) => list.map((item) => item.id);

  it('has unique ids in every collection', () => {
    for (const list of [users, posts, comments, likes, shares, mediaAttachments]) {
      expect(new Set(ids(list)).size).toBe(list.length);
    }
  });

  it('meets the quantity requirements', () => {
    expect(users.length).toBeGreaterThanOrEqual(6);
    expect(users.filter((user) => !user.allowSharing).length).toBeGreaterThanOrEqual(2);
    expect(posts.length).toBeGreaterThanOrEqual(15);
    expect(comments.length).toBeGreaterThanOrEqual(30);
    expect(comments.some((comment) => comment.atSeconds !== undefined)).toBe(true);
    expect(posts.filter((post) => post.text && post.media.length === 0).length).toBeGreaterThanOrEqual(2);
    const withType = (type: string) => posts.filter((post) => post.media.some((media) => media.type === type)).length;
    expect(withType('audio')).toBeGreaterThanOrEqual(4);
    expect(withType('video')).toBeGreaterThanOrEqual(3);
    expect(withType('image')).toBeGreaterThanOrEqual(4);
    expect(posts.filter((post) => post.media.length > 1).length).toBeGreaterThanOrEqual(2);
  });

  it('has a post whose sharing override differs from its author', () => {
    const differs = posts.some((post) => {
      const author = users.find((user) => user.id === post.authorId);
      return (
        (post.sharingOverride === 'allow' && author?.allowSharing === false) ||
        (post.sharingOverride === 'deny' && author?.allowSharing === true)
      );
    });
    expect(differs).toBe(true);
  });

  it('only references existing users and posts', () => {
    const userIds = new Set(ids(users));
    const postIds = new Set(ids(posts));
    for (const post of posts) expect(userIds.has(post.authorId)).toBe(true);
    for (const item of [...comments, ...likes, ...shares]) {
      expect(postIds.has(item.postId)).toBe(true);
      expect(userIds.has('authorId' in item ? item.authorId : item.userId)).toBe(true);
    }
    for (const media of mediaAttachments) expect(postIds.has(media.postId)).toBe(true);
  });

  it('keeps counts consistent with the related records', () => {
    for (const post of posts) {
      expect(post.commentCount, post.id).toBe(comments.filter((comment) => comment.postId === post.id).length);
      expect(post.likeCount, post.id).toBe(likes.filter((like) => like.postId === post.id).length);
      expect(post.shareCount, post.id).toBe(shares.filter((share) => share.postId === post.id).length);
      expect(post.media.map((media) => media.id)).toEqual(
        mediaAttachments.filter((media) => media.postId === post.id).map((media) => media.id),
      );
    }
  });

  it('gives every image and video its dimensions and every media item alt text', () => {
    for (const media of mediaAttachments) {
      expect(media.alt.trim().length, media.id).toBeGreaterThan(0);
      if (media.type !== 'audio') {
        expect(media.width).toBeGreaterThan(0);
        expect(media.height).toBeGreaterThan(0);
      }
      if (media.type !== 'image') expect(media.durationSeconds).toBeGreaterThan(0);
    }
  });
});
