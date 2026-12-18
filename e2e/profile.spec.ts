import { expect, test, waitForScreen } from './fixtures';

test('shows the header, the gallery and the posts', async ({ page }) => {
  // The demo is seeded relative to today: fix the day the mock data was written for (src/test/demo.ts).
  await page.clock.setFixedTime(new Date('2026-12-16T10:00:00'));
  await page.goto('/users/u5');
  await waitForScreen(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Aiko Tanaka');
  const header = page.locator('main header').first();
  for (const text of ['@aiko.strings', 'Vienna, Austria', 'Joined January 2025', 'violin', 'classical']) {
    await expect(header).toContainText(text);
  }
  await expect(header).toContainText('Sharing is off by default for Aiko Tanaka’s posts');
  await expect(page.locator('[aria-labelledby=media-title] li a')).toHaveCount(4);
  await expect(page.getByRole('list', { name: 'Posts by Aiko Tanaka, newest first' }).locator(':scope > li')).toHaveCount(2);
});

test('your own profile has the "You" badge and the Profile tab is current', async ({ page }) => {
  await page.goto('/users/u1');
  await waitForScreen(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lena Park');
  await expect(page.locator('main header').first()).toContainText('You');
  await expect(page.getByRole('link', { name: 'Profile' })).toHaveAttribute('aria-current', 'page');
});

test('a gallery tile opens its post, and Back returns to the profile', async ({ page }) => {
  await page.goto('/users/u7');
  await waitForScreen(page);
  const tile = page.locator('[aria-labelledby=media-title] li a').first();
  const href = await tile.getAttribute('href');
  await tile.click();
  await expect(page).toHaveURL(new RegExp(`${href ?? ''}$`));
  await page.goBack();
  await expect(page).toHaveURL(/\/users\/u7$/);
});

test('moving to another profile never shows the previous name', async ({ page }) => {
  await page.goto('/users/u7');
  await waitForScreen(page);
  const previousName = (await page.getByRole('heading', { level: 1 }).innerText()).trim();
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { seen: string[] }).seen = seen;
    new MutationObserver(() => {
      seen.push(`${location.pathname}|${document.querySelector('h1')?.textContent ?? ''}`);
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  const link = page.locator('[aria-labelledby=posts-title] article').first().locator('ul a[href^="/users/"]').filter({ hasText: /\w/ }).first();
  const name = (await link.innerText()).trim();
  const target = (await link.getAttribute('href')) ?? '';
  expect(target).toMatch(/^\/users\/u\d+$/);
  expect(target).not.toBe('/users/u7');
  await link.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
  const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen);
  expect(seen.filter((entry) => entry.startsWith(`${target}|${previousName}`))).toEqual([]);
});
