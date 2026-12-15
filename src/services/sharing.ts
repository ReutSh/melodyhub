import type { Post, User } from '../types';

/**
 * The sharing rule (specs/product.md §8). The only place it is implemented:
 * components read `post.canShare` instead of re-implementing it.
 */
export function canShare(
  post: Pick<Post, 'sharingOverride'>,
  author: Pick<User, 'allowSharing'>,
): boolean {
  switch (post.sharingOverride) {
    case 'allow':
      return true;
    case 'deny':
      return false;
    case 'inherit':
      return author.allowSharing;
  }
}
