import { expect, test, waitForScreen } from './fixtures';

test('/ redirects to /feed', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/feed$/);
  await expect(page).toHaveTitle('Feed · MelodyHub');
});

test('unknown URLs show Not Found inside the layout', async ({ page }) => {
  for (const url of ['/nope', '/posts/9999', '/users/9999']) {
    await page.goto(url);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/We couldn’t find that/);
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
    await expect(page).toHaveTitle('Not found · MelodyHub');
  }
});

test('deep links and refresh work', async ({ page }) => {
  await page.goto('/posts/p3');
  await waitForScreen(page);
  await expect(page.locator('main article')).toHaveCount(1);
  await page.reload();
  await waitForScreen(page);
  await expect(page).toHaveTitle(/’s post · MelodyHub$/);
  await page.goto('/users/u5');
  await waitForScreen(page);
  await expect(page).toHaveTitle('Aiko Tanaka · MelodyHub');
});

test('client-side navigation, Back and Forward, without a full reload', async ({ page }) => {
  await page.goto('/feed');
  await waitForScreen(page);
  await page.evaluate(() => {
    (window as unknown as { marker: number }).marker = 42;
  });
  await page.getByRole('link', { name: 'Profile' }).click();
  await expect(page).toHaveURL(/\/users\/u1$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/feed$/);
  await page.goForward();
  await expect(page).toHaveURL(/\/users\/u1$/);
  expect(await page.evaluate(() => (window as unknown as { marker?: number }).marker)).toBe(42);
});

test('the active tab is marked, and the skip link focuses main', async ({ page }) => {
  await page.goto('/feed');
  await waitForScreen(page);
  await expect(page.getByRole('link', { name: 'Feed', exact: true })).toHaveAttribute('aria-current', 'page');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  await expect(page).toHaveURL(/\/feed$/);
});

test('navigation is a bottom tab bar on phones and a top bar from 768px', async ({ page }) => {
  await page.goto('/feed');
  const nav = page.getByRole('navigation', { name: 'Main' });
  const position = () => nav.evaluate((el) => getComputedStyle(el).position);
  expect(await position()).toBe('fixed');
  await page.setViewportSize({ width: 768, height: 1024 });
  expect(await position()).not.toBe('fixed');
});
