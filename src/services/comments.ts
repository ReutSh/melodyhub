import type { Comment, CommentWithAuthor } from '../types';
import { COMMENT_MAX, commentPermissions } from '../utils/comments';
import { delay, simulateWrite } from './delay';
import { newId } from './messaging';
import { getCurrentUserId } from './session';
import { getStoreGeneration, saveStore, store } from './store';

/**
 * Writing comments (added to Stage 1 at the owner's request, 2026-12-18): add, edit and delete,
 * kept in the demo store like everything else. Stage 2 keeps these signatures over a real API.
 * Rules: anyone can comment; you edit and delete your own; a post's author can also delete
 * others' comments on it, but not edit them.
 */

/** A rule the change breaks, with the message to show. */
export class CommentRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CommentRuleError';
  }
}

async function refuse(message: string): Promise<never> {
  await delay();
  throw new CommentRuleError(message);
}

/** The text as it will be saved, or why it can't be. */
function checkText(text: string): { text: string } | { error: string } {
  const trimmed = text.trim();
  if (!trimmed) return { error: 'Write something first' };
  if (trimmed.length > COMMENT_MAX) return { error: `Keep it to ${String(COMMENT_MAX)} characters or fewer` };
  return { text: trimmed };
}

/** Runs a write once the "server" accepts it; a reset during the wait means it belongs to discarded data. */
async function write<T>(apply: () => T): Promise<T> {
  const generation = getStoreGeneration();
  await simulateWrite();
  if (getStoreGeneration() !== generation) throw new Error('The demo data was reset while saving');
  const result = apply();
  saveStore();
  return result;
}

function withAuthor(comment: Comment): CommentWithAuthor {
  const author = store.users.find((user) => user.id === comment.authorId);
  if (!author) throw new Error(`User ${comment.authorId} is missing`);
  return structuredClone({ ...comment, author });
}

export async function addComment(postId: string, text: string): Promise<CommentWithAuthor> {
  const checked = checkText(text);
  if ('error' in checked) return refuse(checked.error);
  if (!store.posts.some((post) => post.id === postId)) return refuse('This post no longer exists');
  const me = getCurrentUserId();
  return write(() => {
    const comment: Comment = { id: newId('c'), postId, authorId: me, text: checked.text, createdAt: new Date().toISOString() };
    const result = withAuthor(comment); // before storing it, so a failure here saves nothing
    store.comments.push(comment);
    return result;
  });
}

export async function editComment(commentId: string, text: string): Promise<CommentWithAuthor> {
  const checked = checkText(text);
  if ('error' in checked) return refuse(checked.error);
  const me = getCurrentUserId();
  const found = store.comments.find((c) => c.id === commentId);
  if (!found) return refuse('This comment no longer exists');
  if (found.authorId !== me) return refuse('You can only edit your own comments');
  return write(() => {
    // Looked up again once the "server" has it: it may have been deleted during the wait.
    const comment = store.comments.find((c) => c.id === commentId);
    if (!comment) throw new CommentRuleError('This comment no longer exists');
    if (comment.authorId !== me) throw new CommentRuleError('You can only edit your own comments');
    if (comment.text !== checked.text) {
      comment.text = checked.text;
      comment.editedAt = new Date().toISOString();
    }
    return withAuthor(comment);
  });
}

export async function deleteComment(commentId: string): Promise<void> {
  const comment = store.comments.find((c) => c.id === commentId);
  if (!comment) return refuse('This comment no longer exists');
  const post = store.posts.find((p) => p.id === comment.postId);
  if (!post || !commentPermissions(comment, post.authorId, getCurrentUserId()).canDelete) {
    return refuse('You can only delete your own comments, or comments on your posts');
  }
  await write(() => {
    store.comments = store.comments.filter((c) => c.id !== commentId);
  });
}

/** The comment writes, for screens to pass to PostCard. */
export const commentActions = { add: addComment, edit: editComment, remove: deleteComment };
