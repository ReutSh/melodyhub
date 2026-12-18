export interface Comment {
  id: string;
  postId: string;
  authorId: string;
  text: string;
  /** Timestamped feedback: position in the post's audio/video, in seconds. */
  atSeconds?: number;
  /** ISO-8601 timestamp. */
  createdAt: string;
  /** Set when its author edits it ("(edited)"). */
  editedAt?: string;
}
