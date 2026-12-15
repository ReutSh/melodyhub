export interface Like {
  id: string;
  postId: string;
  userId: string;
  /** ISO-8601 timestamp. */
  createdAt: string;
}
