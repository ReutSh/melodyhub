import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { getFeed, getPostById } from '../../services';
import { postsOf } from '../../test/feed';
import { renderWithRouter } from '../../test/render';
import { PostCard } from './PostCard';

const noop = { onLikeChange: vi.fn(), onShareChange: vi.fn() };

async function feedPost(id: string) {
  const post = postsOf(await getFeed()).find((candidate) => candidate.id === id);
  if (!post) throw new Error(`missing ${id}`);
  return post;
}

describe('PostCard', () => {
  it('compact: an article labelled by the author, with a link that opens the post', async () => {
    const post = await feedPost('p1');
    const { user } = renderWithRouter(<PostCard post={post} variant="compact" {...noop} />);
    const article = screen.getByRole('article', { name: post.author.name });
    expect(within(article).getAllByRole('listitem')).toHaveLength(2);
    await user.click(screen.getByRole('link', { name: `Open post by ${post.author.name}` }));
    expect(screen.getByTestId('path')).toHaveTextContent('/posts/p1');
  });

  it('compact: the author link opens the profile', async () => {
    const post = await feedPost('p1');
    const { user } = renderWithRouter(<PostCard post={post} variant="compact" {...noop} />);
    await user.click(screen.getByRole('link', { name: post.author.name }));
    expect(screen.getByTestId('path')).toHaveTextContent(`/users/${post.authorId}`);
  });

  it('full: every comment under a "Comments" heading, and no link to itself', async () => {
    const post = await getPostById('p1');
    if (!post) throw new Error('missing p1');
    renderWithRouter(<PostCard post={post} variant="full" {...noop} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Comments' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(post.commentCount);
    expect(screen.queryByRole('link', { name: /Open post by/ })).not.toBeInTheDocument();
  });

  it('passes the sharing rule to the share button', async () => {
    renderWithRouter(<PostCard post={await feedPost('p2')} variant="compact" {...noop} />);
    expect(screen.getByRole('button', { name: /^Share/ })).toHaveAttribute('aria-disabled', 'true');
  });

  it('saves likes and shares through the screen’s functions, with the post id', async () => {
    const onLikeChange = vi.fn(() => Promise.resolve({ liked: true, count: 6 }));
    const onShareChange = vi.fn(() => Promise.resolve({ shared: true, count: 3 }));
    const post = await feedPost('p1');
    const { user } = renderWithRouter(<PostCard post={post} variant="compact" onLikeChange={onLikeChange} onShareChange={onShareChange} />);
    await user.click(screen.getByRole('button', { name: /^Like/ }));
    await user.click(screen.getByRole('button', { name: /^Share/ }));
    expect(onLikeChange).toHaveBeenCalledWith('p1', !post.likedByCurrentUser);
    expect(onShareChange).toHaveBeenCalledWith('p1', !post.sharedByCurrentUser);
  });

  it('shows whether the current user already liked the post', async () => {
    const post = await feedPost('p2'); // Lena (u1) likes p2 in the mocks
    expect(post.likedByCurrentUser).toBe(true);
    renderWithRouter(<PostCard post={post} variant="compact" {...noop} />);
    expect(screen.getByRole('button', { name: /^Like/ })).toHaveAttribute('aria-pressed', 'true');
  });
});
