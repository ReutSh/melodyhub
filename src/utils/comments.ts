/** The longest comment, in characters (after trimming). */
export const COMMENT_MAX = 1000;

/**
 * Who may do what with a comment: you edit and delete your own; a post's author can also delete
 * others' comments on it, but not edit them. The service enforces it; screens show buttons from it.
 */
export function commentPermissions(comment: { authorId: string }, postAuthorId: string, me: string): { canEdit: boolean; canDelete: boolean } {
  const own = comment.authorId === me;
  return { canEdit: own, canDelete: own || postAuthorId === me };
}
