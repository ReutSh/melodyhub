import type { Page } from '@playwright/test';
import { DEMO_PORT, FAILING_PORT } from '../playwright.config';
import { axeViolations, expect, hasHorizontalScroll, test, waitForScreen } from './fixtures';

// Writing comments: add, edit and delete (added at the owner's request, 2026-12-18).
// Seed: p1 is Lena's post (c1 by Kofi, c4 by Lena); p2 is Marcus's.

const DEMO = `http://localhost:${String(DEMO_PORT)}`;
const field = (page: Page) => page.getByRole('textbox', { name: 'Write a comment' });
const comments = (page: Page) => page.getByRole('region', { name: 'Comments' }).getByRole('listitem');

// A comment shows only once it's saved, so seeing it is enough before a reload.

test.describe('comments', () => {
  test.use({ baseURL: DEMO }); // has "Reset demo data", so each test starts from the seed

  test('post, edit and delete my comment; each survives a refresh', async ({ page }) => {
    await page.goto('/posts/p2');
    await waitForScreen(page);
    const before = await comments(page).count();

    await field(page).fill('Those harmonies are lush');
    await page.getByRole('button', { name: 'Post' }).click();
    await expect(comments(page)).toHaveCount(before + 1);
    await expect(field(page)).toHaveValue('');
    await expect(comments(page).last()).toContainText('Those harmonies are lush');
    await page.reload();
    await waitForScreen(page);
    const mine = comments(page).last();
    await expect(mine).toContainText('Those harmonies are lush');

    await mine.getByRole('button', { name: /^Edit/ }).click();
    const editor = page.getByRole('textbox', { name: 'Edit your comment' });
    await expect(editor).toBeFocused();
    await editor.fill('Those harmonies are gorgeous');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(mine).toContainText('Those harmonies are gorgeous');
    await expect(mine).toContainText('(edited)');
    await expect(mine.getByRole('button', { name: /^Edit/ })).toBeFocused();
    await page.reload();
    await waitForScreen(page);
    await expect(comments(page).last()).toContainText('(edited)');

    await comments(page).last().getByRole('button', { name: /^Delete/ }).click();
    const confirm = page.getByRole('dialog', { name: 'Delete this comment?' });
    expect(await axeViolations(page)).toEqual([]);
    await confirm.getByRole('button', { name: 'Delete' }).click();
    await expect(confirm).toBeHidden();
    await expect(comments(page)).toHaveCount(before);
    await expect(field(page)).toBeFocused();
    await page.reload();
    await waitForScreen(page);
    await expect(comments(page)).toHaveCount(before);
  });

  test('on my post I can delete others’ comments but not edit them; on others’ posts, only my own', async ({ page }) => {
    await page.goto('/posts/p1');
    await waitForScreen(page);
    const kofi = comments(page).filter({ hasText: 'Kofi Mensah' }).first();
    await expect(kofi.getByRole('button', { name: /^Delete.*Kofi Mensah$/ })).toBeVisible();
    await expect(kofi.getByRole('button', { name: /^Edit/ })).toHaveCount(0);

    await page.goto('/posts/p2');
    await waitForScreen(page);
    for (const item of await comments(page).all()) {
      await expect(item.getByRole('button')).toHaveCount(0); // nobody's comment here is Lena's
    }
  });

  test('from the feed: write a comment on a card; the count goes up', async ({ page }) => {
    await page.goto('/feed');
    await waitForScreen(page);
    const card = page.getByRole('article').filter({ has: page.getByRole('textbox', { name: 'Write a comment' }) }).first();
    const countLink = card.getByRole('link', { name: /^\d+ comments?$/ });
    const before = Number((await countLink.textContent())?.match(/\d+/)?.[0]);
    await card.getByRole('textbox', { name: 'Write a comment' }).click();
    await page.keyboard.type('Nice one');
    await page.keyboard.press('ControlOrMeta+Enter');
    // Saved: the field clears, the comment shows and the card's count goes up, without a reload.
    await expect(card.getByRole('textbox', { name: 'Write a comment' })).toHaveValue('');
    await expect(card.getByRole('listitem').filter({ hasText: 'Nice one' })).toBeVisible();
    await expect(card.getByRole('link', { name: `${String(before + 1)} comments`, exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/feed$/); // typing and posting didn't open the post
    const href = await countLink.getAttribute('href');
    await page.reload();
    await waitForScreen(page);
    await expect(page.locator(`main article a[href="${href ?? ''}"]`).filter({ hasText: /^\d+ comments?$/ })).toHaveText(`${String(before + 1)} comments`);
  });

  for (const width of [320, 768, 1440]) {
    test(`the post page with the comment field: no sideways scroll, no axe violations at ${String(width)}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/posts/p1');
      await waitForScreen(page);
      expect(await hasHorizontalScroll(page)).toBe(false);
      expect(await axeViolations(page)).toEqual([]);
    });
  }
});

test.describe('on the failing build', () => {
  test.use({ baseURL: `http://localhost:${String(FAILING_PORT)}` });

  test('a comment that fails to save keeps its text, with the reason', async ({ page }) => {
    await page.goto('/posts/p2');
    await waitForScreen(page);
    const before = await comments(page).count();
    await field(page).fill('This won’t save');
    await page.getByRole('button', { name: 'Post' }).click();
    await expect(page.getByRole('alert')).toHaveText('Simulated network error');
    await expect(field(page)).toHaveValue('This won’t save');
    await expect(comments(page)).toHaveCount(before);
  });
});
