import { comments } from '../mocks/comments';
import { posts } from '../mocks/posts';
import { users } from '../mocks/users';
import type { CommentWithAuthor, MediaAttachment, Post, PostWithDetails, User } from '../types';
import { delay } from './delay';
import { setMembership } from './membership';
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
 * The store changes right away (so a page opened next already sees it) and is put back if
 * the save fails. Resolves with the saved state and the new total, so the UI adopts the server's truth.
 */
export async function setPostLiked(postId: string, liked: boolean): Promise<{ liked: boolean; count: number }> {
  findPost(postId);
  const { on, count } = await setMembership({
    key: `like:${postId}`,
    read: () => store.likes,
    write: (rows) => (store.likes = rows),
    isTarget: (like) => like.postId === postId,
    make: () => ({ id: `l-${postId}-${CURRENT_USER_ID}`, postId, userId: CURRENT_USER_ID, createdAt: new Date().toISOString() }),
    on: liked,
  });
  return { liked: on, count };
}

/**
 * Shares or unshares a post as the current user. Sharing a post that can't be shared is
 * rejected, enforcing the rule on the "server" too (specs/product.md §8). Removing your own
 * share is always allowed, e.g. after the author turns sharing off. Same timing as setPostLiked.
 */
export async function setPostShared(postId: string, shared: boolean): Promise<{ shared: boolean; count: number }> {
  const post = findPost(postId);
  if (shared && !canShare(post, findUser(post.authorId))) {
    await delay();
    throw new Error('The author has disabled sharing for this post');
  }
  const { on, count } = await setMembership({
    key: `share:${postId}`,
    read: () => store.shares,
    write: (rows) => (store.shares = rows),
    isTarget: (share) => share.postId === postId,
    make: () => ({ id: `s-${postId}-${CURRENT_USER_ID}`, postId, userId: CURRENT_USER_ID, createdAt: new Date().toISOString() }),
    on: shared,
  });
  return { shared: on, count };
}

/** All posts, newest first, each with its first comments. Synchronous: getFeed (feed.ts) adds the latency. */
export function listFeedPosts(): PostWithDetails[] {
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
