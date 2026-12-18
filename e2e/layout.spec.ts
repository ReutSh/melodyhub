import { expect, hasHorizontalScroll, test, waitForScreen } from './fixtures';

const SCREENS = [
  '/feed',
  '/posts/p5',
  '/posts/p17',
  '/posts/p18',
  '/users/u5',
  '/users/u6',
  '/users/u8',
  '/users/u9',
  '/users/u10',
  '/opportunities/o7',
  '/opportunities/o9',
  '/opportunities/new',
  '/opportunities',
  '/opportunities?type=event&past=1',
  '/opportunities/o14',
  '/opportunities/o19',
  '/opportunities/o18/manage',
  '/nope',
  '/messages',
  '/messages/cv-kofi',
  '/messages/cv-sam',
  '/messages/cv-collective',
  '/messages/nope',
  '/settings/privacy',
];

for (const width of [320, 375, 768, 1440]) {
  test(`no horizontal scroll at ${String(width)}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const url of SCREENS) {
      await page.goto(url);
      await waitForScreen(page);
      expect(await hasHorizontalScroll(page), url).toBe(false);
    }
  });
}

test('the gallery has 2, 3 and 4 columns at 375, 768 and 1440px', async ({ page }) => {
  for (const [width, columns] of [
    [375, 2],
    [768, 3],
    [1440, 4],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/users/u5');
    await waitForScreen(page);
    const count = await page
      .locator('[aria-labelledby=media-title] ul')
      .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
    expect(count, `${String(width)}px`).toBe(columns);
  }
});
