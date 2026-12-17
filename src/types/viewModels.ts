import type { Comment } from './comment';
import type { OpportunityWithDetails } from './opportunity';
import type { Post } from './post';
import type { User } from './user';

/** A comment joined with its author, as returned by services. */
export interface CommentWithAuthor extends Comment {
  author: User;
}

/** A post joined with its author and comments, as returned by services. */
export interface PostWithDetails extends Post {
  author: User;
  /** Feed: the first 2 comments. Post page: all comments. */
  comments: CommentWithAuthor[];
  /** Computed by the service from `sharingOverride` and `author.allowSharing`. */
  canShare: boolean;
  likedByCurrentUser: boolean;
  sharedByCurrentUser: boolean;
}

/** One entry in the feed: a post or an opportunity, merged newest first. */
export type FeedItem = { kind: 'post'; post: PostWithDetails } | { kind: 'opportunity'; opportunity: OpportunityWithDetails };
