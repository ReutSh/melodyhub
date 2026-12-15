import type { MediaAttachment } from './media';

/** Per-post sharing setting; 'inherit' follows the author's `allowSharing`. */
export type SharingOverride = 'inherit' | 'allow' | 'deny';

export interface Post {
  id: string;
  authorId: string;
  text: string;
  /** Ordered; may be empty for text-only posts. */
  media: MediaAttachment[];
  sharingOverride: SharingOverride;
  likeCount: number;
  commentCount: number;
  shareCount: number;
  /** ISO-8601 timestamp. */
  createdAt: string;
}
