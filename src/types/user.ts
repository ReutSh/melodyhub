export interface User {
  id: string;
  name: string;
  /** Unique handle including the leading "@", e.g. "@lena.keys". */
  handle: string;
  avatarUrl: string;
  coverUrl: string;
  bio: string;
  instruments: string[];
  genres: string[];
  location?: string;
  /** Privacy setting: sharing is opt-in (specs/product.md §8). */
  allowSharing: boolean;
  /** ISO-8601 timestamp. */
  createdAt: string;
}
