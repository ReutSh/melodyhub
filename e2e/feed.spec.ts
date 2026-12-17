import { expect, test, waitForScreen } from './fixtures';

test('shows a loading skeleton, then every post newest first', async ({ page }) => {
  // Hold the clock, so the skeleton stays up until the test moves time past the mock latency.
  await page.clock.install();
  await page.goto('/feed');
  await expect(page.getByRole('status').filter({ hasText: 'Loading the feed' })).toBeVisible();
  await page.clock.runFor(700);
  await waitForScreen(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Feed');
  const posts = page.getByRole('list', { name: 'Posts, newest first' }).locator(':scope > li > article');
  await expect(posts).toHaveCount(18);
  const dates = await posts.locator('header time').evaluateAll((times) => times.map((t) => t.getAttribute('datetime') ?? ''));
  expect([...dates].sort().reverse()).toEqual(dates);
});

test('clicking a card opens the post; the author link opens the profile', async ({ page }) => {
  await page.goto('/feed');
  await waitForScreen(page);
  const card = page.locator('main article').first();
  const box = await card.boundingBox();
  if (!box) throw new Error('no card');
  await page.mouse.click(box.x + 6, box.y + box.height / 2);
  await expect(page).toHaveURL(/\/posts\/p1$/);
  await page.goBack();
  await waitForScreen(page);
  await page.locator('main article').first().getByRole('link', { name: 'Lena Park' }).first().click();
  await expect(page).toHaveURL(/\/users\/u1$/);
});

test('media controls and the like button do not open the post', async ({ page }) => {
  await page.goto('/feed');
  await waitForScreen(page);
  const audio = page.locator('main article audio').first();
  await audio.click({ position: { x: 20, y: 20 } });
  const like = page.locator('main article').first().getByRole('button', { name: /^Like/ });
  await like.click();
  await expect(like).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/\/feed$/);
});
