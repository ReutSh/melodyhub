import { describe, expect, it } from 'vitest';
import { seedDemoData } from '../services/demo/seed';
import { utcToZonedParts } from '../utils/time';
import { mediaAttachments } from './media';

const NOW = new Date('2027-01-05T12:00:00.000Z');
const { users, posts, comments, likes, shares, opportunities, opportunityInterests } = seedDemoData(NOW);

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

  // Edge cases from specs/stage-1-improvements.md §3.
  describe('edge cases', () => {
    const user = (id: string) => {
      const found = users.find((u) => u.id === id);
      if (!found) throw new Error(`missing ${id}`);
      return found;
    };

    it('has very long names', () => {
      expect(users.some((u) => u.name === 'Maximiliana Konstantinopoulou-Vanderbilt')).toBe(true);
      expect(users.some((u) => u.name === 'The Extraordinarily Long-Winded Midnight Brass & Strings Collective')).toBe(true);
    });

    it('has at least 2 users without a photo, one of them long-named', () => {
      const noPhoto = users.filter((u) => !u.avatarUrl);
      expect(noPhoto.length).toBeGreaterThanOrEqual(2);
      expect(noPhoto.some((u) => u.name.length > 30)).toBe(true);
    });

    it('has users without location, cover or bio, and with empty instruments or genres', () => {
      expect(users.some((u) => !u.location)).toBe(true);
      expect(users.some((u) => !u.coverUrl)).toBe(true);
      expect(users.some((u) => !u.bio)).toBe(true);
      expect(users.some((u) => u.instruments.length === 0)).toBe(true);
      expect(users.some((u) => u.genres.length === 0)).toBe(true);
    });

    it('has a completely empty profile with no activity', () => {
      const empty = user('u10');
      expect(Object.keys(empty).sort()).toEqual(['allowSharing', 'createdAt', 'genres', 'handle', 'id', 'instruments', 'name']);
      expect(empty.instruments).toEqual([]);
      expect(empty.genres).toEqual([]);
      expect(posts.filter((p) => p.authorId === 'u10')).toEqual([]);
      expect(comments.filter((c) => c.authorId === 'u10')).toEqual([]);
      expect(likes.filter((l) => l.userId === 'u10')).toEqual([]);
      expect(shares.filter((s) => s.userId === 'u10')).toEqual([]);
    });

    it('has an 800+ character post with paragraphs, and one with a long unbroken URL', () => {
      expect(posts.some((p) => p.text.length >= 800 && p.text.includes('\n\n'))).toBe(true);
      expect(posts.some((p) => /https?:\/\/\S{80,}/.test(p.text))).toBe(true);
    });

    it('has posts with no comments and a post with 30+ comments', () => {
      expect(posts.some((p) => p.commentCount === 0)).toBe(true);
      expect(posts.some((p) => p.commentCount >= 30)).toBe(true);
    });

    it('has a media item with a long title', () => {
      expect(mediaAttachments.some((m) => (m.title ?? '').length > 80)).toBe(true);
    });

    it('keeps comments oldest first within each post', () => {
      for (const post of posts) {
        const dates = comments.filter((c) => c.postId === post.id).map((c) => c.createdAt);
        expect([...dates].sort(), post.id).toEqual(dates);
      }
    });
  });
});

// specs/stage-1.md §14.2: mock files hold no fixed dates; every date is relative to "now".
describe('relative mock dates', () => {
  const LATER = new Date('2027-04-20T08:30:00.000Z');
  const later = seedDemoData(LATER);
  const shift = LATER.getTime() - NOW.getTime();
  const pastRows = { users, posts, comments, likes, shares, opportunities, opportunityInterests };

  it('puts everything that already happened before now, and every event after it', () => {
    for (const [name, rows] of Object.entries(pastRows)) {
      for (const row of rows) expect(Date.parse(row.createdAt), `${name} ${row.id}`).toBeLessThanOrEqual(NOW.getTime());
    }
    for (const opportunity of opportunities) {
      if (opportunity.startsAt) expect(Date.parse(opportunity.startsAt), opportunity.id).toBeGreaterThan(NOW.getTime());
    }
  });

  it('moves every creation time by exactly the difference between two "now"s', () => {
    for (const [name, rows] of Object.entries(pastRows)) {
      const moved = later[name as keyof typeof later];
      rows.forEach((row, index) => {
        expect(Date.parse(moved[index]?.createdAt ?? ''), `${name} ${row.id}`).toBe(Date.parse(row.createdAt) + shift);
      });
    }
  });

  it('keeps each event’s local time in its own zone, a whole number of days later', () => {
    opportunities.forEach((opportunity, index) => {
      const moved = later.opportunities[index];
      if (!opportunity.startsAt || !opportunity.timeZone || !moved?.startsAt) {
        expect(moved?.startsAt).toBeUndefined();
        return;
      }
      const before = utcToZonedParts(opportunity.startsAt, opportunity.timeZone);
      const after = utcToZonedParts(moved.startsAt, opportunity.timeZone);
      expect(after.time, opportunity.id).toBe(before.time);
      expect(after.date > before.date, opportunity.id).toBe(true);
    });
  });

  it('includes both demo personas', () => {
    expect(users.find((user) => user.id === 'u1')?.name).toBe('Lena Park');
    expect(users.find((user) => user.id === 'u11')?.name).toBe('Marisol Vega');
  });
});

describe('mock text that names a weekday', () => {
  it('lands on that weekday where it happens, whatever "now" is', () => {
    for (const now of [NOW, new Date('2027-04-20T08:30:00.000Z'), new Date('2027-07-04T23:59:00.000Z')]) {
      const byId = new Map(seedDemoData(now).opportunities.map((o) => [o.id, o]));
      const weekday = (id: string) => {
        const o = byId.get(id);
        if (!o?.startsAt || !o.timeZone) throw new Error(`${id} has no date`);
        return new Date(`${utcToZonedParts(o.startsAt, o.timeZone).date}T00:00:00Z`).getUTCDay();
      };
      expect(weekday('o1'), 'o1: a Friday residency').toBe(5);
      expect(weekday('o5'), 'o5: Monday metal jam').toBe(1);
    }
  });
});
