import type { MessageAudio, MessageImage } from '../types';

/**
 * Sample media for the demo composer (specs/stage-1.md §14.4, §14.8): photos from Picsum and audio
 * from SoundHelix, the hosts the feed already uses. No camera or microphone is ever opened.
 */
const picsum = (seed: string, width: number, height: number): string =>
  `https://picsum.photos/seed/${seed}/${String(width)}/${String(height)}`;

export const DEMO_PHOTOS: readonly MessageImage[] = [
  { url: picsum('mh-rehearsal-room', 960, 720), width: 960, height: 720, alt: 'A rehearsal room with amps and a drum kit' },
  { url: picsum('mh-stage-lights', 960, 640), width: 960, height: 640, alt: 'Stage lights over an empty stage' },
  { url: picsum('mh-piano-keys', 800, 800), width: 800, height: 800, alt: 'Close-up of piano keys' },
  { url: picsum('mh-setlist', 720, 960), width: 720, height: 960, alt: 'A handwritten set list' },
  { url: picsum('mh-venue-front', 960, 640), width: 960, height: 640, alt: 'The front of a small venue at night' },
  { url: picsum('mh-guitar-case', 960, 720), width: 960, height: 720, alt: 'A guitar in an open case' },
];

/** One of the sample photos, by position (wraps around). */
export function demoPhoto(index: number): MessageImage {
  const photo = DEMO_PHOTOS[index % DEMO_PHOTOS.length];
  if (!photo) throw new Error('No demo photos');
  return photo;
}

const SOUNDHELIX = 'https://www.soundhelix.com/examples/mp3';

/** Clips a simulated recording sends; the stated length is the length "recorded". */
export const DEMO_AUDIO_URLS: readonly string[] = [
  `${SOUNDHELIX}/SoundHelix-Song-3.mp3`,
  `${SOUNDHELIX}/SoundHelix-Song-4.mp3`,
  `${SOUNDHELIX}/SoundHelix-Song-5.mp3`,
];

export function demoAudio(index: number, durationSeconds: number): MessageAudio {
  return { url: DEMO_AUDIO_URLS[index % DEMO_AUDIO_URLS.length] ?? DEMO_AUDIO_URLS[0] ?? '', durationSeconds };
}

/** The other person's "camera" in a video call: a CC0 looping clip (MDN's sample, as the feed uses). */
export const DEMO_CALL_VIDEO = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';
