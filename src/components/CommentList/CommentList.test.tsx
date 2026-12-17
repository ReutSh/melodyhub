import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { getPostById } from '../../services';
import { renderWithRouter } from '../../test/render';
import { CommentList } from './CommentList';

describe('CommentList', () => {
  it('shows an empty state when there are no comments', () => {
    renderWithRouter(<CommentList comments={[]} totalCount={0} />);
    expect(screen.getByText('No comments yet')).toBeInTheDocument();
  });

  it('shows the comments and a pluralized "View all" link when truncated', async () => {
    const post = await getPostById('p1');
    if (!post) throw new Error('missing p1');
    const { user } = renderWithRouter(
      <CommentList comments={post.comments.slice(0, 2)} totalCount={post.commentCount} postId="p1" />,
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    await user.click(screen.getByRole('link', { name: `View all ${String(post.commentCount)} comments` }));
    expect(screen.getByTestId('path')).toHaveTextContent('/posts/p1');
  });

  it('has no "View all" link when every comment is shown', async () => {
    const post = await getPostById('p1');
    if (!post) throw new Error('missing p1');
    renderWithRouter(<CommentList comments={post.comments} totalCount={post.commentCount} postId="p1" />);
    expect(screen.queryByRole('link', { name: /View all/ })).not.toBeInTheDocument();
  });
});
