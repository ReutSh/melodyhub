import type { DemoClock } from '../services/demo/clock';
import type { Comment, Like, Post, Share } from '../types';
import { mediaAttachments } from './media';

type PostRecord = Omit<Post, 'media' | 'likeCount' | 'commentCount' | 'shareCount'>;

/** Raw post rows. Media and counts are derived below so they always match the other mocks. */
function buildPostRecords(t: DemoClock): PostRecord[] {
  return [
    {
      id: 'p1',
      authorId: 'u1',
      text: 'Trio take 3 of my original "Blue Hour" from last night’s session. We finally found the tempo — slower than I thought. Headphones recommended 🎧',
      sharingOverride: 'inherit',
      createdAt: t.ago({ hours: 23, minutes: 30 }),
    },
    {
      id: 'p2',
      authorId: 'u3',
      text: 'Kitchen-table demo of a new one, "Paper Lanterns". Still unsure about the bridge — feedback very welcome. Lyric sheet attached.',
      sharingOverride: 'inherit',
      createdAt: t.ago({ days: 2, hours: 16, minutes: 50 }),
    },
    {
      id: 'p3',
      authorId: 'u2',
      text: 'Late-night beat, 92 BPM, key of F minor. Looking for a vocalist or a sax player to take this somewhere. Who’s in?',
      sharingOverride: 'inherit',
      createdAt: t.ago({ days: 3, hours: 9, minutes: 15 }),
    },
    {
      id: 'p4',
      authorId: 'u4',
      text: 'Blast beat practice at 220. Building toward 240 by the end of the month. Wrists are holding up 💪',
      sharingOverride: 'inherit',
      createdAt: t.ago({ days: 4, hours: 22, minutes: 40 }),
    },
    {
      id: 'p5',
      authorId: 'u5',
      text: 'First rehearsal in the big hall for the season-opening concert. Brahms 4 and a lot of pencil marks. Feel free to share this one — come hear us at the concert!',
      sharingOverride: 'allow',
      createdAt: t.ago({ days: 6, minutes: 55 }),
    },
    {
      id: 'p6',
      authorId: 'u6',
      text: 'Lesson tip of the week: when learning Travis picking, mute the strings with your left hand and practice only the right-hand pattern until it’s automatic. Then add chords. Slow is fast!',
      sharingOverride: 'inherit',
      createdAt: t.ago({ days: 6, hours: 16 }),
    },
    {
      id: 'p7',
      authorId: 'u7',
      text: 'A little clip from our weekend show at The Deaf Institute. Thank you Manchester, you were LOUD. "Static Hearts" live 👇',
      sharingOverride: 'inherit',
      createdAt: t.ago({ days: 7, hours: 10, minutes: 20 }),
    },
    {
      id: 'p8',
      authorId: 'u1',
      text: 'Where the practicing (and procrastinating) happens.',
      sharingOverride: 'inherit',
      createdAt: t.ago({ days: 8, hours: 20, minutes: 45 }),
    },
    {
      id: 'p9',
      authorId: 'u2',
      text: 'Collab call: I’ve got 6 beats that need live keys. Jazz or gospel background ideal. Remote is fine — send me something you made!',
      sharingOverride: 'inherit',
      createdAt: t.ago({ days: 9, hours: 13, minutes: 30 }),
    },
    {
      id: 'p10',
      authorId: 'u3',
      text: 'Porch session: my take on "Harvest Moon". One take, no edits, a few mosquitoes.',
      sharingOverride: 'inherit',
      createdAt: t.ago({ days: 10, hours: 12, minutes: 10 }),
    },
    {
      id: 'p11',
      authorId: 'u4',
      text: 'Rough mix of the drum tracking for our EP. Honest question for the producers here: is the kick cutting through enough?',
      sharingOverride: 'inherit',
      createdAt: t.ago({ days: 11, hours: 19 }),
    },
    {
      id: 'p12',
      authorId: 'u6',
      text: 'Lesson 12: Travis picking, slowed down. Video for the hand position, plus a play-along track to practice with.',
      sharingOverride: 'inherit',
      createdAt: t.ago({ days: 12, hours: 23, minutes: 30 }),
    },
    {
      id: 'p13',
      authorId: 'u7',
      text: 'Winter tour poster is here! Six cities, six tiny sweaty rooms. Tickets at the venues.',
      sharingOverride: 'inherit',
      createdAt: t.ago({ days: 14, hours: 15 }),
    },
    {
      id: 'p14',
      authorId: 'u1',
      text: 'Who’s coming to the open jazz jam on Thursday? Planning the tune list — keeping this one between us, so no sharing please.',
      sharingOverride: 'deny',
      createdAt: t.ago({ days: 15, hours: 17, minutes: 15 }),
    },
    {
      id: 'p15',
      authorId: 'u5',
      text: 'Practice diary, day 41 of the Chaconne. The arpeggio section is finally starting to sing.',
      sharingOverride: 'inherit',
      createdAt: t.ago({ days: 18, hours: 1, minutes: 40 }),
    },
    {
      id: 'p16',
      authorId: 'u7',
      text: 'Our new single "Neon Rain" is finished! Mixed, mastered, and very fuzzy. Cover art by our bassist.',
      sharingOverride: 'inherit',
      createdAt: t.ago({ days: 19, hours: 14 }),
    },
    {
      // Edge case: 800+ characters with paragraphs, and 30+ comments.
      id: 'p17',
      authorId: 'u8',
      text: 'Long post warning: here is everything I learned from three months of slow practice on the Bach cello suites, written down mostly so I stop forgetting it.\n\n1. Slow is not the same as careful. Playing at half tempo only helps if every note is already the note you want at full tempo: the same bow distribution, the same shifts, the same vibrato width. Otherwise you are just rehearsing a different, slower piece.\n\n2. Record everything. My ears lie to me in the moment and tell the truth on the recording, usually the next morning, usually unkindly.\n\n3. Rests are music. I used to treat them as time to fix my left hand. Now I count them out loud, and the phrases finally breathe.\n\n4. Pick one thing per session. Monday is intonation, Tuesday is bow speed, Wednesday is the shifts in the Sarabande. Trying to fix everything at once fixed nothing.\n\nIf anyone has tips for the chords in the Prelude to the third suite, I am all ears. Recording of the Sarabande coming next week, theremin cover of the Gigue strictly optional.',
      sharingOverride: 'inherit',
      createdAt: t.ago({ days: 1, hours: 21 }),
    },
    {
      // Edge case: a long unbroken URL, and a track with a long title.
      id: 'p18',
      authorId: 'u9',
      text: 'Full rehearsal recording and the charts for the new arrangement are up here: https://drive.example.com/collective/rehearsals/2026-12-winter-season/final-final-v3-reallyfinal/full-ensemble-take-07-with-strings-overdubs.wav',
      sharingOverride: 'inherit',
      createdAt: t.ago({ days: 4, hours: 13 }),
    },
  ];
}

const countByPost = (rows: readonly { postId: string }[], postId: string): number =>
  rows.filter((row) => row.postId === postId).length;

/** Posts with their media and counts, derived from the other mocks so they always match. */
export function buildPosts(t: DemoClock, rows: { likes: Like[]; comments: Comment[]; shares: Share[] }): Post[] {
  return buildPostRecords(t).map((record) => ({
    ...record,
    media: mediaAttachments.filter((media) => media.postId === record.id),
    likeCount: countByPost(rows.likes, record.id),
    commentCount: countByPost(rows.comments, record.id),
    shareCount: countByPost(rows.shares, record.id),
  }));
}
