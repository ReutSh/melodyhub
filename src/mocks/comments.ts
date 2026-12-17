import type { Comment } from '../types';

/**
 * Comments, oldest first per post. `atSeconds` marks timestamped feedback on audio/video.
 * p6, p9 and p13 deliberately have no comments (empty state).
 */
export const comments: readonly Comment[] = [
  // p1: Lena, "Blue Hour"
  { id: 'c1', postId: 'p1', authorId: 'u2', text: 'That left-hand voicing at 1:42 is gorgeous. Could flip that into a sample so easily.', atSeconds: 102, createdAt: '2026-12-15T09:58:00.000Z' },
  { id: 'c2', postId: 'p1', authorId: 'u6', text: 'Lovely, unhurried tempo. The bass solo really breathes.', createdAt: '2026-12-15T10:21:00.000Z' },
  { id: 'c3', postId: 'p1', authorId: 'u5', text: 'The reharm on the last A section gave me chills. Is that a tritone sub on the turnaround?', atSeconds: 318, createdAt: '2026-12-15T11:04:00.000Z' },
  { id: 'c4', postId: 'p1', authorId: 'u1', text: '@aiko.strings yes! Db7 into C. Stole it from Bill Evans, no shame.', createdAt: '2026-12-15T11:30:00.000Z' },

  // p2: Sofia, "Paper Lanterns" demo
  { id: 'c5', postId: 'p2', authorId: 'u6', text: 'The chorus melody is so singable. Maybe try a capo on 2 so the high note sits easier?', atSeconds: 64, createdAt: '2026-12-13T17:02:00.000Z' },
  { id: 'c6', postId: 'p2', authorId: 'u7', text: 'This needs to be on the EP. Full stop.', createdAt: '2026-12-13T18:45:00.000Z' },
  { id: 'c7', postId: 'p2', authorId: 'u3', text: 'Thank you both 🥹 trying the capo tonight.', createdAt: '2026-12-13T19:10:00.000Z' },

  // p3: Kofi, beat looking for a vocalist
  { id: 'c8', postId: 'p3', authorId: 'u3', text: 'Ok this is a vibe. I have a verse that might fit — DM?', createdAt: '2026-12-13T00:30:00.000Z' },
  { id: 'c9', postId: 'p3', authorId: 'u1', text: 'Those Rhodes chords at 0:48 are so warm. What’s the chain?', atSeconds: 48, createdAt: '2026-12-13T08:15:00.000Z' },
  { id: 'c10', postId: 'p3', authorId: 'u2', text: '@lena.keys Rhodes → tape sim → a little chorus. Nothing fancy!', createdAt: '2026-12-13T09:02:00.000Z' },
  { id: 'c11', postId: 'p3', authorId: 'u4', text: 'Kick could use a touch more low end on phones, but the groove is right there.', createdAt: '2026-12-13T12:40:00.000Z' },

  // p4: Dmitri, blast beat practice
  { id: 'c12', postId: 'p4', authorId: 'u7', text: 'How are your wrists still attached', createdAt: '2026-12-11T11:05:00.000Z' },
  { id: 'c13', postId: 'p4', authorId: 'u6', text: 'Clean as anything. What’s your warm-up routine?', createdAt: '2026-12-11T13:20:00.000Z' },
  { id: 'c14', postId: 'p4', authorId: 'u4', text: '@sam.teaches.folk 15 min singles on a pad, slow to fast. Boring but it works.', createdAt: '2026-12-11T14:00:00.000Z' },

  // p5: Aiko, rehearsal photos
  { id: 'c15', postId: 'p5', authorId: 'u1', text: 'That hall! Can’t wait for the concert.', createdAt: '2026-12-10T09:30:00.000Z' },
  { id: 'c16', postId: 'p5', authorId: 'u3', text: 'The score markings are art in themselves.', createdAt: '2026-12-10T12:12:00.000Z' },

  // p7: Velvet Static, live clip
  { id: 'c17', postId: 'p7', authorId: 'u4', text: 'The drop at 0:03 is massive. Who’s on drums? They rule.', atSeconds: 3, createdAt: '2026-12-08T23:15:00.000Z' },
  { id: 'c18', postId: 'p7', authorId: 'u2', text: 'Need the multitracks from this show. Would love to remix it.', createdAt: '2026-12-09T10:00:00.000Z' },
  { id: 'c19', postId: 'p7', authorId: 'u3', text: 'Was there! Best gig of the year.', createdAt: '2026-12-09T12:34:00.000Z' },

  // p8: Lena, practice setup
  { id: 'c20', postId: 'p8', authorId: 'u6', text: 'Proper cozy. Is that a Rhodes Mark I?', createdAt: '2026-12-07T13:00:00.000Z' },
  { id: 'c21', postId: 'p8', authorId: 'u1', text: '@sam.teaches.folk Mark II Stage 73. Heavy but worth it.', createdAt: '2026-12-07T13:45:00.000Z' },

  // p10: Sofia, acoustic cover
  { id: 'c22', postId: 'p10', authorId: 'u5', text: 'Your voice and that sunset — perfect pairing.', createdAt: '2026-12-05T21:30:00.000Z' },
  { id: 'c23', postId: 'p10', authorId: 'u7', text: 'Harmonies at 0:02 gave me goosebumps.', atSeconds: 2, createdAt: '2026-12-06T09:10:00.000Z' },

  // p11: Dmitri, asking for mix feedback
  { id: 'c24', postId: 'p11', authorId: 'u2', text: 'Kick is a bit buried under the guitars around 2:10. Try a small boost around 60 Hz.', atSeconds: 130, createdAt: '2026-12-04T15:20:00.000Z' },
  { id: 'c25', postId: 'p11', authorId: 'u7', text: 'Snare sounds huge. Toms could be a little brighter.', createdAt: '2026-12-04T17:45:00.000Z' },
  { id: 'c26', postId: 'p11', authorId: 'u4', text: 'Great notes, thank you. Revised mix coming this week.', createdAt: '2026-12-04T19:00:00.000Z' },

  // p12: Sam, Travis picking lesson
  { id: 'c27', postId: 'p12', authorId: 'u3', text: 'Finally clicked for me at the slow tempo. Thank you!', createdAt: '2026-12-03T11:15:00.000Z' },
  { id: 'c28', postId: 'p12', authorId: 'u1', text: 'Is the thumb alternating bass always on the beat?', createdAt: '2026-12-03T14:40:00.000Z' },
  { id: 'c29', postId: 'p12', authorId: 'u6', text: '@lena.keys yes — thumb is the metronome, fingers are the melody.', createdAt: '2026-12-03T15:05:00.000Z' },

  // p14: Lena, jam session question
  { id: 'c30', postId: 'p14', authorId: 'u2', text: 'I’ll be there with a bass.', createdAt: '2026-11-30T16:20:00.000Z' },
  { id: 'c31', postId: 'p14', authorId: 'u6', text: 'If it’s not too jazzy for a folk guy, count me in!', createdAt: '2026-11-30T18:00:00.000Z' },

  // p15: Aiko, Chaconne
  { id: 'c32', postId: 'p15', authorId: 'u1', text: 'The arpeggio section starting at 3:35 is so controlled.', atSeconds: 215, createdAt: '2026-11-28T09:00:00.000Z' },

  // p16: Velvet Static, "Neon Rain"
  { id: 'c33', postId: 'p16', authorId: 'u3', text: 'That chorus is stuck in my head forever now.', createdAt: '2026-11-26T20:30:00.000Z' },
  { id: 'c34', postId: 'p16', authorId: 'u2', text: 'The fuzz on the guitar at 1:10 is perfect.', atSeconds: 70, createdAt: '2026-11-27T10:15:00.000Z' },

  // p17: Maximiliana's long practice post, a long thread (edge case: 30+ comments)
  ...longThread(),

  // p18: the Collective's rehearsal
  { id: 'c67', postId: 'p18', authorId: 'u8', text: 'Twelve horns?! Save me a seat at the next rehearsal.', createdAt: '2026-12-11T21:10:00.000Z' },
];

/** 32 comments on p17, five minutes apart, oldest first. The long-named band comments first, so it shows in the feed preview. */
function longThread(): Comment[] {
  const thread: readonly (readonly [authorId: string, text: string])[] = [
    ['u9', 'Point 3 is going on our rehearsal-room wall.'],
    ['u5', 'Same experience with the Chaconne. Recording is brutal but honest.'],
    ['u8', '@aiko.strings brutal is the word.'],
    ['u1', 'One thing per session is such good advice. I always try to fix everything.'],
    ['u4', 'Rests are music. As a drummer I feel personally addressed.'],
    ['u6', 'For the Prelude chords: try rolling them from the bottom, slower than feels right.'],
    ['u8', '@sam.folk thank you, trying that tonight.'],
    ['u2', 'Can I sample the theremin Gigue when it happens?'],
    ['u8', '@kofibeats only if you credit the theremin.'],
    ['u3', 'Saving this whole post.'],
    ['u7', 'We need a cellist for one song on the next record. Interested?'],
    ['u8', '@velvetstatic very! Messaging you.'],
    ['u9', 'Our string section agrees with every word.'],
    ['u1', 'Half tempo with full-tempo intent is the hardest thing to teach.'],
    ['u5', 'Which edition are you using?'],
    ['u8', '@aiko.strings Bärenreiter, with too many pencil marks.'],
    ['u4', 'Monday intonation, Tuesday bow speed: stealing this for drums. Monday ghost notes.'],
    ['u6', 'The Sarabande shifts are the worst. Good luck!'],
    ['u2', 'Recording yourself is the best and worst thing.'],
    ['u3', 'Do you warm up with scales or with the piece?'],
    ['u8', '@sofiasings scales first, always. Ten minutes.'],
    ['u7', 'Theremin Gigue or it didn’t happen.'],
    ['u9', 'Seconded. We’ll add a horn part.'],
    ['u1', 'Looking forward to the Sarabande recording.'],
    ['u5', 'Have you tried practicing the shifts without the bow?'],
    ['u8', '@aiko.strings yes, ghost shifting helped a lot.'],
    ['u4', '240 BPM Gigue when?'],
    ['u8', '@dmitri.blastbeat never.'],
    ['u6', 'This thread is a whole masterclass.'],
    ['u2', 'Agreed, bookmarking.'],
    ['u3', 'Thank you for writing this down.'],
    ['u8', 'Thank you all! Recording coming next week.'],
  ];
  const start = Date.parse('2026-12-14T12:30:00.000Z');
  return thread.map(([authorId, text], index) => ({
    id: `c${String(35 + index)}`,
    postId: 'p17',
    authorId,
    text,
    createdAt: new Date(start + index * 5 * 60_000).toISOString(),
  }));
}
