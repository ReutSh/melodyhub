import type { Page } from '@playwright/test';
import { FAILING_PORT } from '../playwright.config';
import { expect, test, waitForScreen } from './fixtures';

// Optimistic UI (specs/stage-1-improvements.md §7). Mock writes take 300–700 ms.

const card = (page: Page, author: string) => page.getByRole('article', { name: author }).first();
const likeButton = (page: Page, author: string) => card(page, author).getByRole('button', { name: /^Like/ });
const countOf = async (page: Page, author: string) => Number(await likeButton(page, author).locator('[aria-hidden=true]').last().innerText());

test('a like shows immediately, before the save finishes, and the count stays right afterwards', async ({ page }) => {
  await page.clock.install(); // a controllable clock, running normally until paused
  await page.goto('/feed');
  await waitForScreen(page);
  const author = "Sam O'Brien";
  const before = await countOf(page, author);
  const wasLiked = (await likeButton(page, author).getAttribute('aria-pressed')) === 'true';
  // Pause the page's clock, so the save (300–700 ms) can't finish until the test moves time on.
  await page.clock.pauseAt(new Date(Date.now() + 60_000));
  await likeButton(page, author).click();
  // One-shot reads (no auto-waiting): the change must already be there while the save is pending.
  expect(await likeButton(page, author).getAttribute('aria-pressed')).toBe(String(!wasLiked));
  expect(await countOf(page, author)).toBe(before + (wasLiked ? -1 : 1));
  await page.clock.runFor(1000);
  await expect(likeButton(page, author)).toHaveAttribute('aria-pressed', String(!wasLiked));
  expect(await countOf(page, author)).toBe(before + (wasLiked ? -1 : 1));
});

test('a saved like is the same on the post page and back on the feed', async ({ page }) => {
  await page.goto('/feed');
  await waitForScreen(page);
  const author = 'Dmitri Volkov';
  await likeButton(page, author).click();
  const pressed = await likeButton(page, author).getAttribute('aria-pressed');
  const count = await countOf(page, author);
  // Open the post straight away, while the like is still saving: the post page must already show it.
  await card(page, author).getByRole('link', { name: /comment/ }).first().click();
  await waitForScreen(page);
  await expect(likeButton(page, author)).toHaveAttribute('aria-pressed', pressed ?? '');
  expect(await countOf(page, author)).toBe(count);
  await page.getByRole('link', { name: 'Back to the feed' }).click();
  await waitForScreen(page);
  await expect(likeButton(page, author)).toHaveAttribute('aria-pressed', pressed ?? '');
  expect(await countOf(page, author)).toBe(count);
});

test('sharing an allowed post toggles, shows a check and announces it', async ({ page }) => {
  await page.goto('/posts/p1');
  await waitForScreen(page);
  const share = page.locator('main article').getByRole('button', { name: /^Share/ });
  await expect(share).toHaveAttribute('aria-pressed', 'false');
  await share.click();
  await expect(share).toHaveAttribute('aria-pressed', 'true');
  await expect(share).toHaveAccessibleName(/Share, 3 shares/);
  await expect(page.locator('main article').getByRole('status').filter({ hasText: 'Shared' })).toHaveText('Shared');
  await share.click();
  await expect(share).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('main article').getByRole('status').filter({ hasText: 'Share removed' })).toHaveText('Share removed');
});

test('a post that can’t be shared stays locked', async ({ page }) => {
  await page.goto('/posts/p2');
  await waitForScreen(page);
  const share = page.locator('main article').getByRole('button', { name: /^Share/ });
  const name = await share.evaluate((el) => el.textContent);
  // force: Playwright treats aria-disabled buttons as not clickable, but a real user can still tap it.
  await share.click({ force: true });
  await page.waitForTimeout(800);
  await expect(share).toHaveAttribute('aria-disabled', 'true');
  expect(await share.evaluate((el) => el.textContent)).toBe(name);
  await expect(share).not.toHaveAttribute('aria-pressed');
});

test('rapid taps end on the last choice, without flicker once the saves finish', async ({ page }) => {
  await page.goto('/posts/p6');
  await waitForScreen(page);
  const like = page.locator('main article').getByRole('button', { name: /^Like/ });
  const start = await like.getAttribute('aria-pressed');
  const end = start === 'true' ? 'false' : 'true';
  // Record every aria-pressed value from now on, to catch flicker.
  await like.evaluate((el) => {
    const seen: (string | null)[] = [];
    (window as unknown as { pressedHistory: (string | null)[] }).pressedHistory = seen;
    new MutationObserver(() => seen.push(el.getAttribute('aria-pressed'))).observe(el, { attributes: true, attributeFilter: ['aria-pressed'] });
  });
  for (let i = 0; i < 5; i++) await like.click(); // an odd number of taps
  const afterTaps = await page.evaluate(() => (window as unknown as { pressedHistory: (string | null)[] }).pressedHistory.length);
  await expect(like).toHaveAttribute('aria-pressed', end);
  await page.waitForTimeout(1600); // both saves (the first, then the latest intent) finish
  await expect(like).toHaveAttribute('aria-pressed', end);
  const history = await page.evaluate(() => (window as unknown as { pressedHistory: (string | null)[] }).pressedHistory);
  // Nothing changed after the last tap: the server's answers matched what was shown.
  expect(history.slice(afterTaps)).toEqual([]);
  await page.reload();
  await waitForScreen(page);
  // The demo is saved in the browser, so the result survives a reload (specs/stage-1.md §14.2).
  await expect(like).toHaveAttribute('aria-pressed', end);
});

test.describe('when saving fails', () => {
  test.use({ baseURL: `http://localhost:${String(FAILING_PORT)}` });

  test('a like rolls back and an error is announced', async ({ page }) => {
    await page.goto('/posts/p6');
    await waitForScreen(page);
    const like = page.locator('main article').getByRole('button', { name: /^Like/ });
    await expect(like).toHaveAccessibleName(/Like, 1 like$/);
    await like.click();
    await expect(page.locator('main article').getByRole('status').filter({ hasText: 'Couldn’t save your like. Try again.' })).toBeVisible();
    await expect(like).toHaveAttribute('aria-pressed', 'false');
    await expect(like).toHaveAccessibleName(/Like, 1 like$/);
  });

  test('a share rolls back and an error replaces "Shared", without moving the buttons', async ({ page }) => {
    await page.goto('/posts/p1');
    await waitForScreen(page);
    const share = page.locator('main article').getByRole('button', { name: /^Share/ });
    const commentsTop = await page.getByRole('heading', { name: 'Comments' }).evaluate((el) => el.getBoundingClientRect().top);
    await share.click();
    await expect(page.getByText('Couldn’t share this post. Try again.')).toBeVisible();
    await expect(share).toHaveAttribute('aria-pressed', 'false');
    await expect(share).toHaveAccessibleName(/Share, 2 shares/);
    expect(await page.getByRole('heading', { name: 'Comments' }).evaluate((el) => el.getBoundingClientRect().top)).toBe(commentsTop);
  });
});

test('messages never move the buttons', async ({ page }) => {
  await page.goto('/posts/p1');
  await waitForScreen(page);
  const article = page.locator('main article');
  const positions = () =>
    article.locator('button, a').evaluateAll((els) => els.map((el) => `${String(el.getBoundingClientRect().left)},${String(el.getBoundingClientRect().top)}`));
  const before = await positions();
  await article.getByRole('button', { name: /^Share/ }).click();
  await expect(article.getByRole('status').filter({ hasText: 'Shared' })).toHaveText('Shared');
  expect(await positions()).toEqual(before);
});

test('with reduced motion, liking doesn’t animate but still shows the liked state', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/posts/p6');
  await waitForScreen(page);
  const like = page.locator('main article').getByRole('button', { name: /^Like/ });
  await like.click();
  const durations = await like.evaluate((el) =>
    [el, ...el.querySelectorAll('*')].map((node) => parseFloat(getComputedStyle(node).animationDuration)),
  );
  expect(Math.max(...durations)).toBeLessThan(0.001);
  await expect(like).toHaveAttribute('aria-pressed', 'true');
});
