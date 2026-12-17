import { expect, test, waitForScreen } from './fixtures';

test('shows a loading skeleton, then every post and opportunity newest first', async ({ page }) => {
  // Hold the clock, so the skeleton stays up until the test moves time past the mock latency.
  await page.clock.install();
  await page.goto('/feed');
  await expect(page.getByRole('status').filter({ hasText: 'Loading the feed' })).toBeVisible();
  await page.clock.runFor(700);
  await waitForScreen(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Feed');
  const items = page.getByRole('list', { name: 'Posts and opportunities, newest first' }).locator(':scope > li > article');
  // 18 posts and 10 opportunities.
  await expect(items).toHaveCount(28);
  await expect(items.filter({ has: page.getByRole('heading', { level: 2 }) })).toHaveCount(10);
  // A post's time is in its header; an opportunity's is in its footer.
  const dates = await items.evaluateAll((articles) =>
    articles.map((article) => (article.querySelector(':scope > header time') ?? article.querySelector('footer time'))?.getAttribute('datetime') ?? ''),
  );
  expect(dates.every(Boolean)).toBe(true);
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
