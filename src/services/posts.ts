import { comments } from '../mocks/comments';
import { posts } from '../mocks/posts';
import { users } from '../mocks/users';
import type { CommentWithAuthor, MediaAttachment, Post, PostWithDetails, User } from '../types';
import { delay } from './delay';
import { canShare } from './sharing';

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

  return structuredClone({
    ...post,
    author,
    comments: postComments,
    canShare: canShare(post, author),
  });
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
