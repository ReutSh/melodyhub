import { describe, expect, it } from 'vitest';
import { REPLIES } from '../services/demo/scripts';
import { seedDemoData } from '../services/demo/seed';
import { utcToZonedParts } from '../utils/time';
import { mediaAttachments } from './media';

const NOW = new Date('2027-01-05T12:00:00.000Z');
const { users, posts, comments, likes, shares, opportunities, opportunityInterests, connections, conversations, messages, calls } =
  seedDemoData(NOW);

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
      expect(Object.keys(empty).sort()).toEqual(['allowSharing', 'createdAt', 'genres', 'handle', 'id', 'instruments', 'name', 'whoCanCall', 'whoCanMessage']);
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
  const pastRows = { users, posts, comments, likes, shares, opportunities, opportunityInterests, connections, conversations, messages, calls };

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
      const moved = later[name as keyof typeof pastRows];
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

// specs/stage-1.md §14.8: the seeded conversations, connections and privacy settings.
describe('mock messaging', () => {
  const { conversationMembers } = seedDemoData(NOW);
  const membersOf = (conversationId: string) => conversationMembers.filter((m) => m.conversationId === conversationId);
  const conversationsOf = (userId: string) => conversations.filter((c) => membersOf(c.id).some((m) => m.userId === userId));
  const messagesIn = (conversationId: string) => messages.filter((m) => m.conversationId === conversationId);
  const unreadFor = (userId: string, conversationId: string) => {
    const lastReadAt = membersOf(conversationId).find((m) => m.userId === userId)?.lastReadAt;
    return messagesIn(conversationId).filter((m) => m.senderId !== userId && (m.kind !== 'call' || calls.find((c) => c.id === m.callId)?.status === 'missed') && (!lastReadAt || m.createdAt > lastReadAt)).length;
  };

  it('gives Lena at least 6 conversations of 8–40 messages, plus a request from Sam', () => {
    const lenas = conversationsOf('u1');
    const accepted = lenas.filter((c) => c.requestState === 'accepted');
    expect(accepted.length).toBeGreaterThanOrEqual(6);
    for (const c of accepted) {
      expect(messagesIn(c.id).length, c.id).toBeGreaterThanOrEqual(8);
      expect(messagesIn(c.id).length, c.id).toBeLessThanOrEqual(40);
    }
    const request = lenas.find((c) => c.requestState === 'pending');
    expect(request).toMatchObject({ requestedBy: 'u6', createdBy: 'u6' });
    expect(messagesIn(request?.id ?? '')).toHaveLength(1);
  });

  it('covers unread, media, call entries, Kofi, Sofia, Marisol and the long name', () => {
    const lenas = conversationsOf('u1').filter((c) => c.requestState === 'accepted');
    expect(lenas.filter((c) => unreadFor('u1', c.id) > 0)).toHaveLength(2);
    const peers = lenas.map((c) => membersOf(c.id).find((m) => m.userId !== 'u1')?.userId);
    expect(peers).toEqual(expect.arrayContaining(['u2', 'u3', 'u11', 'u9']));
    const lenaMessages = messages.filter((m) => lenas.some((c) => c.id === m.conversationId));
    expect(lenaMessages.some((m) => m.kind === 'image')).toBe(true);
    expect(lenaMessages.some((m) => m.kind === 'audio')).toBe(true);
    expect(lenaMessages.some((m) => m.kind === 'text' && m.text.length > 500)).toBe(true);
    const callStatuses = calls.filter((call) => lenas.some((c) => c.id === call.conversationId)).map((call) => call.status);
    expect(callStatuses).toEqual(expect.arrayContaining(['ended', 'missed']));
    expect(conversationsOf('u11').length).toBeGreaterThanOrEqual(3);
  });

  it('is consistent: two members each, call entries point at calls, times in order', () => {
    for (const c of conversations) {
      expect(membersOf(c.id), c.id).toHaveLength(2);
      const own = messagesIn(c.id);
      expect(own.at(-1)?.createdAt, c.id).toBe(c.lastActivityAt);
      expect(own.every((m) => membersOf(c.id).some((member) => member.userId === m.senderId)), c.id).toBe(true);
    }
    for (const m of messages) if (m.kind === 'call') expect(calls.some((call) => call.id === m.callId), m.id).toBe(true);
    for (const call of calls) {
      if (call.status === 'ended') expect(call.durationSeconds).toBeGreaterThan(0);
    }
  });

  it('has at least 3 scripted reply lines for every user', () => {
    for (const user of users) expect(REPLIES[user.id]?.length ?? 0, user.id).toBeGreaterThanOrEqual(3);
  });

  it('has connections between real users, and both a "connections only" and a "nobody" setting', () => {
    const ids = new Set(users.map((u) => u.id));
    for (const c of connections) expect(ids.has(c.followerId) && ids.has(c.followeeId), c.id).toBe(true);
    const connected = (a: string, b: string) =>
      connections.some((c) => (c.followerId === a && c.followeeId === b) || (c.followerId === b && c.followeeId === a));
    for (const peer of ['u2', 'u3', 'u5', 'u7', 'u11']) expect(connected('u1', peer), peer).toBe(true);
    expect(connected('u1', 'u6')).toBe(false);
    expect(users.some((u) => u.whoCanMessage === 'connections')).toBe(true);
    expect(users.some((u) => u.whoCanMessage === 'nobody')).toBe(true);
  });
});
