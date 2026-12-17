import type { Page } from '@playwright/test';
import { expect, test, waitForScreen } from './fixtures';

// Context-aware Back link (specs/stage-1-improvements.md §5).

const backLink = (page: Page) => page.getByRole('link', { name: /^Back to / });

/** Scrolls so the given element is in the middle of the viewport, and returns the scroll position. */
async function scrollTo(page: Page, selector: string): Promise<number> {
  await page.locator(selector).evaluate((el) => {
    el.scrollIntoView({ block: 'center' });
  });
  return page.evaluate(() => window.scrollY);
}

test('opened from a profile: "Back to {name}’s profile" returns there, at the same scroll position', async ({ page }) => {
  await page.goto('/users/u5');
  await waitForScreen(page);
  const scrollY = await scrollTo(page, '[aria-labelledby=posts-title] li:last-child article');
  expect(scrollY).toBeGreaterThan(200);
  await page.locator('[aria-labelledby=posts-title] li:last-child article').getByRole('link', { name: /comment/ }).first().click();
  await expect(page).toHaveURL(/\/posts\/p\d+$/);
  await expect(backLink(page)).toHaveText('Back to Aiko Tanaka’s profile');
  await expect(backLink(page)).toHaveAttribute('href', '/users/u5');

  await backLink(page).click();
  await expect(page).toHaveURL(/\/users\/u5$/);
  await waitForScreen(page);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrollY - 50);
});

test('opened from a gallery tile: Back returns to the profile', async ({ page }) => {
  await page.goto('/users/u7');
  await waitForScreen(page);
  await page.locator('[aria-labelledby=media-title] li a').first().click();
  await expect(backLink(page)).toHaveText('Back to The Velvet Static’s profile');
  await backLink(page).click();
  await expect(page).toHaveURL(/\/users\/u7$/);
});

test('opened from the feed: "Back to the feed" returns to the same place in the feed', async ({ page }) => {
  await page.goto('/feed');
  await waitForScreen(page);
  const scrollY = await scrollTo(page, 'main ol > li:nth-child(6)');
  await page.locator('main ol > li:nth-child(6) article').getByRole('link', { name: /comment/ }).first().click();
  await expect(backLink(page)).toHaveText('Back to the feed');
  await backLink(page).click();
  await expect(page).toHaveURL(/\/feed$/);
  await waitForScreen(page);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrollY - 50);
});

test('a refresh keeps the context, and Back still returns to the profile', async ({ page }) => {
  await page.goto('/users/u5');
  await waitForScreen(page);
  await page.locator('[aria-labelledby=posts-title] article').first().getByRole('link', { name: /comment/ }).first().click();
  await expect(backLink(page)).toHaveText('Back to Aiko Tanaka’s profile');
  await page.reload();
  await waitForScreen(page);
  await expect(backLink(page)).toHaveText('Back to Aiko Tanaka’s profile');
  await backLink(page).click();
  await expect(page).toHaveURL(/\/users\/u5$/);
});

test('after a refresh, Back still returns to the same place in the feed', async ({ page }) => {
  await page.goto('/feed');
  await waitForScreen(page);
  const scrollY = await scrollTo(page, 'main ol > li:nth-child(6)');
  await page.locator('main ol > li:nth-child(6) article').getByRole('link', { name: /comment/ }).first().click();
  await expect(backLink(page)).toHaveText('Back to the feed');
  await page.reload();
  await waitForScreen(page);
  await backLink(page).click();
  await expect(page).toHaveURL(/\/feed$/);
  await waitForScreen(page);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrollY - 50);
});

test('Back from one profile to another restores the scroll position (same screen, new data)', async ({ page }) => {
  await page.goto('/users/u5');
  await waitForScreen(page);
  const last = '[aria-labelledby=posts-title] li:last-child article';
  const scrollY = await scrollTo(page, last);
  expect(scrollY).toBeGreaterThan(200);
  await page.locator(last).locator('ul a[href^="/users/"]:not([href="/users/u5"])').filter({ hasText: /\w/ }).first().click();
  await expect(page).not.toHaveURL(/\/users\/u5$/);
  await waitForScreen(page);
  await page.goBack();
  await expect(page).toHaveURL(/\/users\/u5$/);
  await waitForScreen(page);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrollY - 50);
});

test('a direct link has no context and falls back to the feed', async ({ page }) => {
  await page.goto('/posts/p8');
  await waitForScreen(page);
  await expect(backLink(page)).toHaveText('Back to the feed');
  await backLink(page).click();
  await expect(page).toHaveURL(/\/feed$/);
});

test('the Back link and the browser’s Back and Forward agree', async ({ page }) => {
  await page.goto('/users/u5');
  await waitForScreen(page);
  await page.locator('[aria-labelledby=posts-title] article').first().getByRole('link', { name: /comment/ }).first().click();
  const postUrl = page.url();
  await backLink(page).click();
  await expect(page).toHaveURL(/\/users\/u5$/);
  // The Back link went back in history, so Forward returns to the post, with its context.
  await page.goForward();
  await expect(page).toHaveURL(postUrl);
  await expect(backLink(page)).toHaveText('Back to Aiko Tanaka’s profile');
  // And the browser's Back does the same as the link.
  await page.goBack();
  await expect(page).toHaveURL(/\/users\/u5$/);
});

test('a modified click on the Back link opens the real URL in a new tab', async ({ page, context }) => {
  await page.goto('/users/u5');
  await waitForScreen(page);
  await page.locator('[aria-labelledby=posts-title] article').first().getByRole('link', { name: /comment/ }).first().click();
  const postUrl = page.url();
  const [newTab] = await Promise.all([context.waitForEvent('page'), backLink(page).click({ modifiers: ['ControlOrMeta'] })]);
  await newTab.waitForLoadState();
  expect(new URL(newTab.url()).pathname).toBe('/users/u5');
  expect(page.url()).toBe(postUrl);
  await newTab.close();
});
