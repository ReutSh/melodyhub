import { expect, test, waitForScreen } from './fixtures';

test('shows the full post with every comment, oldest first', async ({ page }) => {
  await page.goto('/posts/p1');
  await expect(page.getByRole('link', { name: 'Back to the feed' })).toBeVisible();
  await waitForScreen(page);
  await expect(page).toHaveTitle('Lena Park’s post · MelodyHub');
  await expect(page.getByRole('heading', { level: 2, name: 'Comments' })).toBeVisible();
  await expect(page.getByText(/View all/)).toHaveCount(0);
  const dates = await page.locator('main article ul time').evaluateAll((times) => times.map((t) => t.getAttribute('datetime') ?? ''));
  expect(dates.length).toBe(4);
  expect([...dates].sort()).toEqual(dates);
});

const SHARING_CASES = [
  ['p1', true, 'author allows sharing'],
  ['p2', false, 'author has sharing off'],
  ['p5', true, "post overrides with 'allow'"],
  ['p14', false, "post overrides with 'deny'"],
] as const;

for (const [id, enabled, why] of SHARING_CASES) {
  test(`share button on ${id} is ${enabled ? 'enabled' : 'disabled'} (${why})`, async ({ page }) => {
    await page.goto(`/posts/${id}`);
    await waitForScreen(page);
    const share = page.locator('main article').getByRole('button', { name: /^Share/ });
    if (enabled) {
      await expect(share).not.toHaveAttribute('aria-disabled');
    } else {
      await expect(share).toHaveAttribute('aria-disabled', 'true');
      await share.focus();
      await expect(share).toHaveAccessibleDescription('The author has disabled sharing');
    }
  });
}

test('a post with no comments shows the empty state', async ({ page }) => {
  await page.goto('/posts/p6');
  await waitForScreen(page);
  await expect(page.getByText('No comments yet')).toBeVisible();
});
