import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithRouter } from '../../test/render';
import type { CommentWithAuthor, User } from '../../types';
import { PostComments } from './PostComments';
import type { CommentActions } from './PostComments';

const user = (id: string, name: string): User =>
  ({ id, name, avatarUrl: '', bio: '', location: '', instruments: [], genres: [] }) as unknown as User;
const LENA = user('u1', 'Lena Park');
const KOFI = user('u2', 'Kofi Mensah');
const comment = (id: string, author: User, text: string): CommentWithAuthor => ({
  id,
  postId: 'p1',
  authorId: author.id,
  author,
  text,
  createdAt: '2026-12-16T08:00:00.000Z',
});
const MINE = comment('c-mine', LENA, 'My first take');
const THEIRS = comment('c-theirs', KOFI, 'Great tone');

const onCountChange = vi.fn();

function setup({ postAuthorId = 'u3', actions = {} }: { postAuthorId?: string; actions?: Partial<CommentActions> } = {}) {
  onCountChange.mockClear();
  const all: CommentActions = {
    add: vi.fn((_postId: string, text: string) => Promise.resolve(comment('c-new', LENA, text))),
    edit: vi.fn((id: string, text: string) => Promise.resolve({ ...MINE, id, text, editedAt: '2026-12-16T09:00:00.000Z' })),
    remove: vi.fn(() => Promise.resolve()),
    ...actions,
  };
  const rendered = renderWithRouter(
    <PostComments
      postId="p1"
      postAuthorId={postAuthorId}
      postAuthorName="Marcus Lee"
      comments={[THEIRS, MINE]}
      totalCount={2}
      compact={false}
      currentUserId="u1"
      actions={all}
      onCountChange={onCountChange}
    />,
  );
  return { ...rendered, actions: all };
}

describe('PostComments', () => {
  it('posts a comment: it shows last, the field clears, and it’s announced', async () => {
    const { user: u, actions } = setup();
    const field = screen.getByRole('textbox', { name: 'Write a comment on Marcus Lee’s post' });
    await u.type(field, '  Lovely mix  ');
    await u.click(screen.getByRole('button', { name: /^Post\s*a comment on Marcus Lee’s post$/ }));
    expect(actions.add).toHaveBeenCalledWith('p1', 'Lovely mix');
    await waitFor(() => {
      expect(screen.getAllByRole('listitem').at(-1)).toHaveTextContent('Lovely mix');
    });
    expect(field).toHaveValue('');
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Comment posted');
    });
  });

  it('won’t post an empty comment, and keeps the text with the reason when saving fails', async () => {
    const { user: u, actions } = setup({ actions: { add: vi.fn(() => Promise.reject(new Error('Simulated network error'))) } });
    await u.click(screen.getByRole('button', { name: /^Post\s*a comment on Marcus Lee’s post$/ }));
    expect(screen.getByRole('alert')).toHaveTextContent('Write something first');
    expect(actions.add).not.toHaveBeenCalled();
    const field = screen.getByRole('textbox', { name: 'Write a comment on Marcus Lee’s post' });
    await u.type(field, 'Hello{Control>}{Enter}{/Control}');
    expect(await screen.findByRole('alert')).toHaveTextContent('Simulated network error');
    expect(field).toHaveValue('Hello');
  });

  it('shows Edit and Delete on my comment only; another’s has neither (not my post)', () => {
    setup();
    const [theirs, mine] = screen.getAllByRole('listitem');
    if (!theirs || !mine) throw new Error('two comments');
    expect(within(mine).getByRole('button', { name: /^Edit/ })).toBeInTheDocument();
    expect(within(mine).getByRole('button', { name: /^Delete/ })).toBeInTheDocument();
    expect(within(theirs).queryByRole('button')).not.toBeInTheDocument();
  });

  it('on my post, I can delete another’s comment but not edit it', () => {
    setup({ postAuthorId: 'u1' });
    const theirs = screen.getAllByRole('listitem')[0];
    if (!theirs) throw new Error('no comment');
    expect(within(theirs).getByRole('button', { name: /^Delete\s*comment by Kofi Mensah$/ })).toBeInTheDocument();
    expect(within(theirs).queryByRole('button', { name: /^Edit/ })).not.toBeInTheDocument();
  });

  it('edits in place: focus moves in, Escape cancels, Save shows "(edited)" and focus returns to Edit', async () => {
    const { user: u, actions } = setup();
    await u.click(screen.getByRole('button', { name: /^Edit/ }));
    const editor = screen.getByRole('textbox', { name: 'Edit your comment' });
    expect(editor).toHaveFocus();
    expect(editor).toHaveValue('My first take');
    await u.keyboard('{Escape}');
    expect(screen.queryByRole('textbox', { name: 'Edit your comment' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Edit/ })).toHaveFocus();

    await u.click(screen.getByRole('button', { name: /^Edit/ }));
    await u.clear(screen.getByRole('textbox', { name: 'Edit your comment' }));
    await u.type(screen.getByRole('textbox', { name: 'Edit your comment' }), 'A better take');
    await u.click(screen.getByRole('button', { name: 'Save' }));
    expect(actions.edit).toHaveBeenCalledWith('c-mine', 'A better take');
    expect(await screen.findByText('A better take')).toBeInTheDocument();
    expect(screen.getByText('(edited)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Edit/ })).toHaveFocus();
  });

  it('deletes after asking; Cancel keeps it; focus goes to the comment field', async () => {
    const { user: u, actions } = setup();
    await u.click(screen.getByRole('button', { name: /^Delete/ }));
    const dialog = screen.getByRole('dialog', { name: 'Delete this comment?' });
    expect(dialog).toHaveTextContent('My first take');
    await u.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(actions.remove).not.toHaveBeenCalled();

    await u.click(screen.getByRole('button', { name: /^Delete/ }));
    await u.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect(actions.remove).toHaveBeenCalledWith('c-mine');
    await waitFor(() => {
      expect(screen.queryByText('My first take')).not.toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Comment deleted');
    });
    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: 'Write a comment on Marcus Lee’s post' })).toHaveFocus();
    });
  });

  it('a post and a delete saving at once leave the right count (changes, not totals)', async () => {
    let finishAdd: (c: CommentWithAuthor) => void = () => undefined;
    const { user: u } = setup({
      actions: {
        add: vi.fn(
          () =>
            new Promise<CommentWithAuthor>((resolve) => {
              finishAdd = resolve;
            }),
        ),
      },
    });
    await u.type(screen.getByRole('textbox', { name: 'Write a comment on Marcus Lee’s post' }), 'Slow one');
    await u.click(screen.getByRole('button', { name: /^Post/ }));
    await u.click(screen.getByRole('button', { name: /^Delete/ }));
    await u.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => {
      expect(onCountChange).toHaveBeenCalledWith(-1);
    });
    finishAdd(comment('c-slow', LENA, 'Slow one'));
    await waitFor(() => {
      expect(onCountChange).toHaveBeenCalledWith(1);
    });
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      expect.stringContaining('Great tone') as unknown,
      expect.stringContaining('Slow one') as unknown,
    ]);
  });

  it('Cancel does nothing while an edit is saving', async () => {
    const { user: u } = setup({ actions: { edit: vi.fn(() => new Promise<CommentWithAuthor>(() => undefined)) } });
    await u.click(screen.getByRole('button', { name: /^Edit/ }));
    await u.click(screen.getByRole('button', { name: 'Save' }));
    await u.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('textbox', { name: 'Edit your comment' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeInTheDocument();
  });

  it('a failed delete says why, and keeps the comment', async () => {
    const { user: u } = setup({ actions: { remove: vi.fn(() => Promise.reject(new Error('This comment no longer exists'))) } });
    await u.click(screen.getByRole('button', { name: /^Delete/ }));
    await u.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent('This comment no longer exists');
    expect(screen.getAllByRole('listitem').at(-1)).toHaveTextContent('My first take');
  });
});
