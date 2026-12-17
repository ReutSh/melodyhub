import { comments } from '../mocks/comments';
import { posts } from '../mocks/posts';
import { users } from '../mocks/users';
import type { CommentWithAuthor, MediaAttachment, Post, PostWithDetails, User } from '../types';
import { delay, simulateWrite } from './delay';
import { canShare } from './sharing';
import { store } from './store';
import { CURRENT_USER_ID } from './users';

/** How many comments each post shows in the feed (specs/stage-1.md §3). */
export const FEED_COMMENT_PREVIEW = 2;

const byNewest = (a: Post, b: Post): number => Date.parse(b.createdAt) - Date.parse(a.createdAt);

function findUser(userId: string): User {
  const user = users.find((candidate) => candidate.id === userId);
  if (!user) {
    throw new Error(`User ${userId} is missing from the mock data`);
  }
  return user;
}

/** Joins a post with its author and comments (oldest first), then deep-copies the result. */
function toPostWithDetails(post: Post, commentLimit?: number): PostWithDetails {
  const author = findUser(post.authorId);
  const postComments: CommentWithAuthor[] = comments
    .filter((comment) => comment.postId === post.id)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
    .slice(0, commentLimit)
    .map((comment) => ({ ...comment, author: findUser(comment.authorId) }));

  const postLikes = store.likes.filter((like) => like.postId === post.id);
  const postShares = store.shares.filter((share) => share.postId === post.id);
  return structuredClone({
    ...post,
    // Counts come from the store, so they include the current user's changes.
    likeCount: postLikes.length,
    shareCount: postShares.length,
    likedByCurrentUser: postLikes.some((like) => like.userId === CURRENT_USER_ID),
    sharedByCurrentUser: postShares.some((share) => share.userId === CURRENT_USER_ID),
    author,
    comments: postComments,
    canShare: canShare(post, author),
  });
}

function findPost(postId: string): Post {
  const post = posts.find((candidate) => candidate.id === postId);
  if (!post) throw new Error(`Post ${postId} doesn’t exist`);
  return post;
}

/**
 * Likes or unlikes a post as the current user. Idempotent: liking twice keeps one like.
 * Resolves with the saved state and the new total, so the UI can adopt the server's truth.
 */
export async function setPostLiked(postId: string, liked: boolean): Promise<{ liked: boolean; count: number }> {
  await simulateWrite();
  findPost(postId);
  const mine = (like: { postId: string; userId: string }) => like.postId === postId && like.userId === CURRENT_USER_ID;
  store.likes = store.likes.filter((like) => !mine(like));
  if (liked) {
    store.likes.push({ id: `l-${postId}-${CURRENT_USER_ID}`, postId, userId: CURRENT_USER_ID, createdAt: new Date().toISOString() });
  }
  return { liked, count: store.likes.filter((like) => like.postId === postId).length };
}

/**
 * Shares or unshares a post as the current user. Rejects when the post can't be shared,
 * enforcing the sharing rule on the "server" too (specs/product.md §8).
 */
export async function setPostShared(postId: string, shared: boolean): Promise<{ shared: boolean; count: number }> {
  await simulateWrite();
  const post = findPost(postId);
  if (shared && !canShare(post, findUser(post.authorId))) {
    throw new Error('The author has disabled sharing for this post');
  }
  const mine = (share: { postId: string; userId: string }) => share.postId === postId && share.userId === CURRENT_USER_ID;
  store.shares = store.shares.filter((share) => !mine(share));
  if (shared) {
    store.shares.push({ id: `s-${postId}-${CURRENT_USER_ID}`, postId, userId: CURRENT_USER_ID, createdAt: new Date().toISOString() });
  }
  return { shared, count: store.shares.filter((share) => share.postId === postId).length };
}

/** All posts, newest first, each with its first comments. */
export async function getFeed(): Promise<PostWithDetails[]> {
  await delay();
  return [...posts].sort(byNewest).map((post) => toPostWithDetails(post, FEED_COMMENT_PREVIEW));
}

/** One post with all its comments, or `null` if it doesn't exist. */
export async function getPostById(postId: string): Promise<PostWithDetails | null> {
  await delay();
  const post = posts.find((candidate) => candidate.id === postId);
  return post ? toPostWithDetails(post) : null;
}

/** A user's posts, newest first, each with its first comments. Empty if the user has none. */
export async function getPostsByUser(userId: string): Promise<PostWithDetails[]> {
  await delay();
  return posts
    .filter((post) => post.authorId === userId)
    .sort(byNewest)
    .map((post) => toPostWithDetails(post, FEED_COMMENT_PREVIEW));
}

/** Every media item from a user's posts, newest post first, for the profile gallery. */
export async function getUserMedia(userId: string): Promise<MediaAttachment[]> {
  await delay();
  const media = posts
    .filter((post) => post.authorId === userId)
    .sort(byNewest)
    .flatMap((post) => post.media);
  return structuredClone(media);
}
