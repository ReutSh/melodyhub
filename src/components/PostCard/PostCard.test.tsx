import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { getFeed, getPostById } from '../../services';
import { renderWithRouter } from '../../test/render';
import { PostCard } from './PostCard';

async function feedPost(id: string) {
  const post = (await getFeed()).find((candidate) => candidate.id === id);
  if (!post) throw new Error(`missing ${id}`);
  return post;
}

describe('PostCard', () => {
  it('compact: an article labelled by the author, with a link that opens the post', async () => {
    const post = await feedPost('p1');
    const { user } = renderWithRouter(<PostCard post={post} variant="compact" />);
    const article = screen.getByRole('article', { name: post.author.name });
    expect(within(article).getAllByRole('listitem')).toHaveLength(2);
    await user.click(screen.getByRole('link', { name: `Open post by ${post.author.name}` }));
    expect(screen.getByTestId('path')).toHaveTextContent('/posts/p1');
  });

  it('compact: the author link opens the profile', async () => {
    const post = await feedPost('p1');
    const { user } = renderWithRouter(<PostCard post={post} variant="compact" />);
    await user.click(screen.getByRole('link', { name: post.author.name }));
    expect(screen.getByTestId('path')).toHaveTextContent(`/users/${post.authorId}`);
  });

  it('full: every comment under a "Comments" heading, and no link to itself', async () => {
    const post = await getPostById('p1');
    if (!post) throw new Error('missing p1');
    renderWithRouter(<PostCard post={post} variant="full" />);
    expect(screen.getByRole('heading', { level: 2, name: 'Comments' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(post.commentCount);
    expect(screen.queryByRole('link', { name: /Open post by/ })).not.toBeInTheDocument();
  });

  it('passes the sharing rule to the share button', async () => {
    renderWithRouter(<PostCard post={await feedPost('p2')} variant="compact" />);
    expect(screen.getByRole('button', { name: /^Share/ })).toHaveAttribute('aria-disabled', 'true');
  });
});
