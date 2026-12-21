import { afterEach, describe, expect, it } from 'vitest';
import { COMMENT_MAX, commentPermissions } from '../utils/comments';
import { addComment, deleteComment, editComment } from './comments';
import { getPostById } from './posts';
import { setCurrentUserId } from './session';
import { resetStore, store } from './store';

// Seed: p1 is Lena's (u1) with comments by u2 (c1) and by Lena (c4); p2 is u3's with a comment by u6 (c5).

async function post(id: string) {
  const found = await getPostById(id);
  if (!found) throw new Error(`missing ${id}`);
  return found;
}

describe('comments', () => {
  afterEach(() => {
    resetStore();
  });

  it('adds a comment as the current user, trimmed, last in the list, and the count goes up', async () => {
    const before = await post('p2');
    const added = await addComment('p2', '  Love the groove  ');
    expect(added).toMatchObject({ postId: 'p2', authorId: 'u1', text: 'Love the groove', author: { id: 'u1' } });
    const after = await post('p2');
    expect(after.commentCount).toBe(before.commentCount + 1);
    expect(after.comments.at(-1)?.id).toBe(added.id);
  });

  it('refuses an empty or too-long comment, and a missing post', async () => {
    await expect(addComment('p2', '   ')).rejects.toThrow('Write something first');
    await expect(addComment('p2', 'x'.repeat(COMMENT_MAX + 1))).rejects.toThrow(`Keep it to ${String(COMMENT_MAX)} characters`);
    await expect(addComment('nope', 'Hi')).rejects.toThrow('This post no longer exists');
    expect(await addComment('p2', 'x'.repeat(COMMENT_MAX))).toBeTruthy();
  });

  it('edits only your own comment, marking it edited (unless nothing changed)', async () => {
    const unchanged = await editComment('c4', store.comments.find((c) => c.id === 'c4')?.text ?? '');
    expect(unchanged.editedAt).toBeUndefined();
    const edited = await editComment('c4', 'Thanks, all!');
    expect(edited).toMatchObject({ text: 'Thanks, all!', editedAt: expect.any(String) as unknown });
    // c1 is u2's comment on Lena's post: the post's author may delete it, not edit it.
    await expect(editComment('c1', 'Changed')).rejects.toThrow('You can only edit your own comments');
  });

  it('deletes your own comment, or any comment on your post, and nothing else', async () => {
    await deleteComment('c4');
    await deleteComment('c1');
    expect(store.comments.some((c) => c.id === 'c1' || c.id === 'c4')).toBe(false);
    await expect(deleteComment('c5')).rejects.toThrow('You can only delete your own comments, or comments on your posts');
    setCurrentUserId('u3'); // p2's author
    await deleteComment('c5');
    expect(store.comments.some((c) => c.id === 'c5')).toBe(false);
  });

  it('commentPermissions: own → edit and delete; on my post → delete only; else neither', () => {
    expect(commentPermissions({ authorId: 'u1' }, 'u2', 'u1')).toEqual({ canEdit: true, canDelete: true });
    expect(commentPermissions({ authorId: 'u2' }, 'u1', 'u1')).toEqual({ canEdit: false, canDelete: true });
    expect(commentPermissions({ authorId: 'u2' }, 'u3', 'u1')).toEqual({ canEdit: false, canDelete: false });
  });

  it('is saved in the store, so it survives a reload', async () => {
    const added = await addComment('p2', 'Saved?');
    expect(store.comments.find((c) => c.id === added.id)?.text).toBe('Saved?');
  });

  it('an edit that lands after the comment was deleted fails, and changes nothing', async () => {
    const editing = editComment('c4', 'Too late');
    store.comments = store.comments.filter((c) => c.id !== 'c4'); // deleted meanwhile
    await expect(editing).rejects.toThrow('This comment no longer exists');
    expect(store.comments.some((c) => c.id === 'c4')).toBe(false);
  });
});
