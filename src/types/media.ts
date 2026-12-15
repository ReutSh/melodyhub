interface MediaBase {
  id: string;
  postId: string;
  url: string;
  /** Required: image alt text, or a description of the audio/video. */
  alt: string;
  title?: string;
}

export interface AudioAttachment extends MediaBase {
  type: 'audio';
  durationSeconds: number;
  /** Cover art. */
  posterUrl?: string;
}

export interface VideoAttachment extends MediaBase {
  type: 'video';
  durationSeconds: number;
  posterUrl?: string;
  width: number;
  height: number;
}

export interface ImageAttachment extends MediaBase {
  type: 'image';
  width: number;
  height: number;
}

export type MediaAttachment = AudioAttachment | VideoAttachment | ImageAttachment;

export type MediaType = MediaAttachment['type'];
