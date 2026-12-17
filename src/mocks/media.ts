import type { MediaAttachment } from '../types';

const SOUNDHELIX = 'https://www.soundhelix.com/examples/mp3';
const MDN_VIDEO = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';
const picsum = (seed: string, width: number, height: number): string =>
  `https://picsum.photos/seed/${seed}/${width.toString()}/${height.toString()}`;

/**
 * Media attachments for all posts, in display order per post.
 * Durations and video dimensions match the real placeholder files
 * (whole seconds, rounded down like the browser's own player).
 * Images are random Lorem Picsum photos, so alt text describes the intended content.
 */
export const mediaAttachments: readonly MediaAttachment[] = [
  // p1: Lena, trio take
  {
    id: 'm1',
    postId: 'p1',
    type: 'audio',
    url: `${SOUNDHELIX}/SoundHelix-Song-1.mp3`,
    title: 'Blue Hour (trio take 3)',
    alt: 'Piano trio recording of the original tune "Blue Hour".',
    durationSeconds: 372,
    posterUrl: picsum('blue-hour', 600, 600),
  },
  // p2: Sofia, demo + lyric sheet
  {
    id: 'm2',
    postId: 'p2',
    type: 'audio',
    url: `${SOUNDHELIX}/SoundHelix-Song-2.mp3`,
    title: 'Paper Lanterns (kitchen demo)',
    alt: 'Voice and acoustic guitar demo of "Paper Lanterns".',
    durationSeconds: 425,
    posterUrl: picsum('paper-lanterns', 600, 600),
  },
  {
    id: 'm3',
    postId: 'p2',
    type: 'image',
    url: picsum('lyric-sheet', 1200, 900),
    alt: 'Handwritten lyric sheet for "Paper Lanterns" with chord names above the lines.',
    width: 1200,
    height: 900,
  },
  // p3: Kofi, beat
  {
    id: 'm4',
    postId: 'p3',
    type: 'audio',
    url: `${SOUNDHELIX}/SoundHelix-Song-3.mp3`,
    title: 'Midnight Drive — 92 BPM',
    alt: 'Lo-fi hip-hop instrumental with a dusty drum loop and Rhodes chords.',
    durationSeconds: 344,
    posterUrl: picsum('midnight-drive', 600, 600),
  },
  // p4: Dmitri, practice video
  {
    id: 'm5',
    postId: 'p4',
    type: 'video',
    url: MDN_VIDEO,
    title: 'Blast beat practice @ 220',
    alt: 'Overhead camera of a drum kit during a fast blast-beat practice run.',
    durationSeconds: 5,
    posterUrl: picsum('drum-practice', 960, 540),
    width: 960,
    height: 540,
  },
  // p5: Aiko, rehearsal photos
  {
    id: 'm6',
    postId: 'p5',
    type: 'image',
    url: picsum('concert-hall', 1200, 800),
    alt: 'Empty concert hall seen from the stage before rehearsal.',
    width: 1200,
    height: 800,
  },
  {
    id: 'm7',
    postId: 'p5',
    type: 'image',
    url: picsum('violin-case', 800, 1000),
    alt: 'Open violin case with a bow and rosin on a wooden chair.',
    width: 800,
    height: 1000,
  },
  {
    id: 'm8',
    postId: 'p5',
    type: 'image',
    url: picsum('score-pages', 1200, 800),
    alt: 'Marked-up orchestral score pages on a music stand.',
    width: 1200,
    height: 800,
  },
  // p7: Velvet Static, live clip
  {
    id: 'm9',
    postId: 'p7',
    type: 'video',
    url: MDN_VIDEO,
    title: 'Live at The Deaf Institute — "Static Hearts"',
    alt: 'Crowd-filmed clip of The Velvet Static playing on a small stage.',
    durationSeconds: 5,
    posterUrl: picsum('live-stage', 960, 540),
    width: 960,
    height: 540,
  },
  // p8: Lena, practice setup
  {
    id: 'm10',
    postId: 'p8',
    type: 'image',
    url: picsum('piano-setup', 1200, 800),
    alt: 'Upright piano with a Rhodes on top, a lamp and a stack of real books.',
    width: 1200,
    height: 800,
  },
  // p10: Sofia, acoustic cover
  {
    id: 'm11',
    postId: 'p10',
    type: 'video',
    url: MDN_VIDEO,
    title: 'Acoustic cover — "Harvest Moon"',
    alt: 'Sofia singing and playing acoustic guitar on a porch at sunset.',
    durationSeconds: 5,
    posterUrl: picsum('porch-sunset', 960, 540),
    width: 960,
    height: 540,
  },
  // p11: Dmitri, drum tracking
  {
    id: 'm12',
    postId: 'p11',
    type: 'audio',
    url: `${SOUNDHELIX}/SoundHelix-Song-4.mp3`,
    title: 'EP drum tracking — rough mix',
    alt: 'Rough mix of drum tracking for an upcoming metal EP.',
    durationSeconds: 302,
    posterUrl: picsum('drum-tracking', 600, 600),
  },
  // p12: Sam, lesson (audio + video)
  {
    id: 'm13',
    postId: 'p12',
    type: 'video',
    url: MDN_VIDEO,
    title: 'Lesson 12 — Travis picking, slow',
    alt: 'Close-up of a right hand Travis picking on an acoustic guitar.',
    durationSeconds: 5,
    posterUrl: picsum('travis-picking', 960, 540),
    width: 960,
    height: 540,
  },
  {
    id: 'm14',
    postId: 'p12',
    type: 'audio',
    url: `${SOUNDHELIX}/SoundHelix-Song-5.mp3`,
    title: 'Lesson 12 — play-along track',
    alt: 'Play-along backing track for the Travis picking lesson.',
    durationSeconds: 353,
  },
  // p13: Velvet Static, tour poster
  {
    id: 'm15',
    postId: 'p13',
    type: 'image',
    url: picsum('tour-poster', 800, 1100),
    alt: 'Tour poster for The Velvet Static winter dates, with six UK cities listed.',
    width: 800,
    height: 1100,
  },
  // p15: Aiko, Chaconne practice
  {
    id: 'm16',
    postId: 'p15',
    type: 'audio',
    url: `${SOUNDHELIX}/SoundHelix-Song-6.mp3`,
    title: 'Bach — Chaconne (practice run)',
    alt: 'Solo violin practice recording of the Chaconne from Bach’s Partita No. 2.',
    durationSeconds: 279,
    posterUrl: picsum('chaconne', 600, 600),
  },
  // p16: Velvet Static, new single + cover art
  {
    id: 'm17',
    postId: 'p16',
    type: 'audio',
    url: `${SOUNDHELIX}/SoundHelix-Song-7.mp3`,
    title: 'Neon Rain',
    alt: 'The Velvet Static’s new single "Neon Rain".',
    durationSeconds: 420,
    posterUrl: picsum('neon-rain', 600, 600),
  },
  {
    id: 'm18',
    postId: 'p16',
    type: 'image',
    url: picsum('neon-rain-art', 1000, 1000),
    alt: 'Cover art for "Neon Rain": a rain-streaked window lit by pink neon.',
    width: 1000,
    height: 1000,
  },
  // p18: the Collective, a track with a very long title
  {
    id: 'm19',
    postId: 'p18',
    type: 'audio',
    url: `${SOUNDHELIX}/SoundHelix-Song-8.mp3`,
    title: 'Nocturne for Twelve Horns, Eight Strings and One Very Patient Upright Bass (Live Rehearsal Take 7, Unmixed)',
    alt: 'A live rehearsal of the Collective’s nocturne for horns, strings and upright bass.',
    durationSeconds: 300,
    posterUrl: picsum('collective-nocturne', 600, 600),
  },
];
