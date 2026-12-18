import type { DemoClock } from '../services/demo/clock';
import type { Comment } from '../types';

/**
 * Comments, oldest first per post. `atSeconds` marks timestamped feedback on audio/video.
 * p6, p9 and p13 deliberately have no comments (empty state).
 */
export function buildComments(t: DemoClock): Comment[] {
  return [
    // p1: Lena, "Blue Hour"
    { id: 'c1', postId: 'p1', authorId: 'u2', text: 'That left-hand voicing at 1:42 is gorgeous. Could flip that into a sample so easily.', atSeconds: 102, createdAt: t.ago({ hours: 23, minutes: 2 }) },
    { id: 'c2', postId: 'p1', authorId: 'u6', text: 'Lovely, unhurried tempo. The bass solo really breathes.', createdAt: t.ago({ hours: 22, minutes: 39 }) },
    { id: 'c3', postId: 'p1', authorId: 'u5', text: 'The reharm on the last A section gave me chills. Is that a tritone sub on the turnaround?', atSeconds: 318, createdAt: t.ago({ hours: 21, minutes: 56 }) },
    { id: 'c4', postId: 'p1', authorId: 'u1', text: '@aiko.strings yes! Db7 into C. Stole it from Bill Evans, no shame.', createdAt: t.ago({ hours: 21, minutes: 30 }) },

    // p2: Sofia, "Paper Lanterns" demo
    { id: 'c5', postId: 'p2', authorId: 'u6', text: 'The chorus melody is so singable. Maybe try a capo on 2 so the high note sits easier?', atSeconds: 64, createdAt: t.ago({ days: 2, hours: 15, minutes: 58 }) },
    { id: 'c6', postId: 'p2', authorId: 'u7', text: 'This needs to be on the EP. Full stop.', createdAt: t.ago({ days: 2, hours: 14, minutes: 15 }) },
    { id: 'c7', postId: 'p2', authorId: 'u3', text: 'Thank you both 🥹 trying the capo tonight.', createdAt: t.ago({ days: 2, hours: 13, minutes: 50 }) },

    // p3: Kofi, beat looking for a vocalist
    { id: 'c8', postId: 'p3', authorId: 'u3', text: 'Ok this is a vibe. I have a verse that might fit — DM?', createdAt: t.ago({ days: 3, hours: 8, minutes: 30 }) },
    { id: 'c9', postId: 'p3', authorId: 'u1', text: 'Those Rhodes chords at 0:48 are so warm. What’s the chain?', atSeconds: 48, createdAt: t.ago({ days: 3, minutes: 45 }) },
    { id: 'c10', postId: 'p3', authorId: 'u2', text: '@lena.keys Rhodes → tape sim → a little chorus. Nothing fancy!', createdAt: t.ago({ days: 2, hours: 23, minutes: 58 }) },
    { id: 'c11', postId: 'p3', authorId: 'u4', text: 'Kick could use a touch more low end on phones, but the groove is right there.', createdAt: t.ago({ days: 2, hours: 20, minutes: 20 }) },

    // p4: Dmitri, blast beat practice
    { id: 'c12', postId: 'p4', authorId: 'u7', text: 'How are your wrists still attached', createdAt: t.ago({ days: 4, hours: 21, minutes: 55 }) },
    { id: 'c13', postId: 'p4', authorId: 'u6', text: 'Clean as anything. What’s your warm-up routine?', createdAt: t.ago({ days: 4, hours: 19, minutes: 40 }) },
    { id: 'c14', postId: 'p4', authorId: 'u4', text: '@sam.teaches.folk 15 min singles on a pad, slow to fast. Boring but it works.', createdAt: t.ago({ days: 4, hours: 19 }) },

    // p5: Aiko, rehearsal photos
    { id: 'c15', postId: 'p5', authorId: 'u1', text: 'That hall! Can’t wait for the concert.', createdAt: t.ago({ days: 5, hours: 23, minutes: 30 }) },
    { id: 'c16', postId: 'p5', authorId: 'u3', text: 'The score markings are art in themselves.', createdAt: t.ago({ days: 5, hours: 20, minutes: 48 }) },

    // p7: Velvet Static, live clip
    { id: 'c17', postId: 'p7', authorId: 'u4', text: 'The drop at 0:03 is massive. Who’s on drums? They rule.', atSeconds: 3, createdAt: t.ago({ days: 7, hours: 9, minutes: 45 }) },
    { id: 'c18', postId: 'p7', authorId: 'u2', text: 'Need the multitracks from this show. Would love to remix it.', createdAt: t.ago({ days: 6, hours: 23 }) },
    { id: 'c19', postId: 'p7', authorId: 'u3', text: 'Was there! Best gig of the year.', createdAt: t.ago({ days: 6, hours: 20, minutes: 26 }) },

    // p8: Lena, practice setup
    { id: 'c20', postId: 'p8', authorId: 'u6', text: 'Proper cozy. Is that a Rhodes Mark I?', createdAt: t.ago({ days: 8, hours: 20 }) },
    { id: 'c21', postId: 'p8', authorId: 'u1', text: '@sam.teaches.folk Mark II Stage 73. Heavy but worth it.', createdAt: t.ago({ days: 8, hours: 19, minutes: 15 }) },

    // p10: Sofia, acoustic cover
    { id: 'c22', postId: 'p10', authorId: 'u5', text: 'Your voice and that sunset — perfect pairing.', createdAt: t.ago({ days: 10, hours: 11, minutes: 30 }) },
    { id: 'c23', postId: 'p10', authorId: 'u7', text: 'Harmonies at 0:02 gave me goosebumps.', atSeconds: 2, createdAt: t.ago({ days: 9, hours: 23, minutes: 50 }) },

    // p11: Dmitri, asking for mix feedback
    { id: 'c24', postId: 'p11', authorId: 'u2', text: 'Kick is a bit buried under the guitars around 2:10. Try a small boost around 60 Hz.', atSeconds: 130, createdAt: t.ago({ days: 11, hours: 17, minutes: 40 }) },
    { id: 'c25', postId: 'p11', authorId: 'u7', text: 'Snare sounds huge. Toms could be a little brighter.', createdAt: t.ago({ days: 11, hours: 15, minutes: 15 }) },
    { id: 'c26', postId: 'p11', authorId: 'u4', text: 'Great notes, thank you. Revised mix coming this week.', createdAt: t.ago({ days: 11, hours: 14 }) },

    // p12: Sam, Travis picking lesson
    { id: 'c27', postId: 'p12', authorId: 'u3', text: 'Finally clicked for me at the slow tempo. Thank you!', createdAt: t.ago({ days: 12, hours: 21, minutes: 45 }) },
    { id: 'c28', postId: 'p12', authorId: 'u1', text: 'Is the thumb alternating bass always on the beat?', createdAt: t.ago({ days: 12, hours: 18, minutes: 20 }) },
    { id: 'c29', postId: 'p12', authorId: 'u6', text: '@lena.keys yes — thumb is the metronome, fingers are the melody.', createdAt: t.ago({ days: 12, hours: 17, minutes: 55 }) },

    // p14: Lena, jam session question
    { id: 'c30', postId: 'p14', authorId: 'u2', text: 'I’ll be there with a bass.', createdAt: t.ago({ days: 15, hours: 16, minutes: 40 }) },
    { id: 'c31', postId: 'p14', authorId: 'u6', text: 'If it’s not too jazzy for a folk guy, count me in!', createdAt: t.ago({ days: 15, hours: 15 }) },

    // p15: Aiko, Chaconne
    { id: 'c32', postId: 'p15', authorId: 'u1', text: 'The arpeggio section starting at 3:35 is so controlled.', atSeconds: 215, createdAt: t.ago({ days: 18 }) },

    // p16: Velvet Static, "Neon Rain"
    { id: 'c33', postId: 'p16', authorId: 'u3', text: 'That chorus is stuck in my head forever now.', createdAt: t.ago({ days: 19, hours: 12, minutes: 30 }) },
    { id: 'c34', postId: 'p16', authorId: 'u2', text: 'The fuzz on the guitar at 1:10 is perfect.', atSeconds: 70, createdAt: t.ago({ days: 18, hours: 22, minutes: 45 }) },

    // p17: Maximiliana's long practice post, a long thread (edge case: 30+ comments)
    ...longThread(t),

    // p18: the Collective's rehearsal
    { id: 'c67', postId: 'p18', authorId: 'u8', text: 'Twelve horns?! Save me a seat at the next rehearsal.', createdAt: t.ago({ days: 4, hours: 11, minutes: 50 }) },
  ];
}

/** 32 comments on p17, five minutes apart, oldest first. The long-named band comments first, so it shows in the feed preview. */
function longThread(t: DemoClock): Comment[] {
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
  const start = Date.parse(t.ago({ days: 1, hours: 20, minutes: 30 }));
  return thread.map(([authorId, text], index) => ({
    id: `c${String(35 + index)}`,
    postId: 'p17',
    authorId,
    text,
    createdAt: new Date(start + index * 5 * 60_000).toISOString(),
  }));
}
