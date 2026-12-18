import type { PrivacyLevel } from './messaging';

export interface User {
  id: string;
  name: string;
  /** Unique handle including the leading "@", e.g. "@lena.keys". */
  handle: string;
  /** Optional: an initials avatar is shown when missing. */
  avatarUrl?: string;
  /** Optional: a gradient is shown when missing. */
  coverUrl?: string;
  bio?: string;
  instruments: string[];
  genres: string[];
  location?: string;
  /** Privacy setting: sharing is opt-in (specs/product.md §8). */
  allowSharing: boolean;
  /** Who can start a conversation with them (product §12.3). Default 'everyone'. */
  whoCanMessage: PrivacyLevel;
  /** Who can call them. Default 'connections'. */
  whoCanCall: PrivacyLevel;
  /** ISO-8601 timestamp. */
  createdAt: string;
}
