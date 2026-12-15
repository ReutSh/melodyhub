export interface Share {
  id: string;
  postId: string;
  userId: string;
  caption?: string;
  /** ISO-8601 timestamp. */
  createdAt: string;
}
