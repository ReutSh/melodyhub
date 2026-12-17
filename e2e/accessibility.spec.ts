import { axeViolations, expect, test, waitForScreen } from './fixtures';

const SCREENS = [
  '/feed',
  '/posts/p2',
  '/posts/p17',
  '/users/u5',
  '/users/u1',
  '/users/u8',
  '/users/u10',
  '/posts/9999',
  '/opportunities/o3',
  '/opportunities/o5',
  '/opportunities/o7',
  '/opportunities/new',
  '/opportunities/nope',
  '/nope',
];

for (const width of [375, 1440]) {
  for (const url of SCREENS) {
    test(`${url} at ${String(width)}px: axe, one h1, landmarks, image alt`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(url);
      await waitForScreen(page);
      expect(await axeViolations(page)).toEqual([]);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.getByRole('banner')).toHaveCount(1);
      await expect(page.getByRole('navigation', { name: 'Main' })).toHaveCount(1);
      await expect(page.locator('img:not([alt])')).toHaveCount(0);
    });
  }
}

test('every Tab stop on the feed has a visible focus ring and is not under the tab bar', async ({ page }) => {
  await page.goto('/feed');
  await waitForScreen(page);
  const problems: string[] = [];
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    const problem = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body || el.tagName === 'AUDIO' || el.tagName === 'VIDEO') return null;
      const ring = (style: CSSStyleDeclaration) => style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2;
      const visible = ring(getComputedStyle(el)) || ring(getComputedStyle(el, '::after'));
      const nav = document.querySelector('nav[aria-label=Main]');
      const box = el.getBoundingClientRect();
      const navBox = nav?.getBoundingClientRect();
      const covered = !el.closest('nav') && navBox !== undefined && navBox.top > innerHeight / 2 && box.bottom > navBox.top + 1;
      return visible && !covered ? null : `${el.tagName} ${el.textContent.trim().slice(0, 30)}`;
    });
    if (problem) problems.push(problem);
  }
  expect(problems).toEqual([]);
});

test('with reduced motion, nothing animates, including the loading skeleton', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await page.goto('/feed');
  const countMoving = () =>
    page.evaluate(
      () =>
        [...document.querySelectorAll('*')].filter((el) => {
          const style = getComputedStyle(el);
          return parseFloat(style.animationDuration) > 0.001 || parseFloat(style.transitionDuration) > 0.001;
        }).length,
    );
  const skeleton = page.getByRole('status').filter({ hasText: 'Loading the feed' });
  await expect(skeleton).toBeVisible();
  const animated = await skeleton.evaluate((el) => [...el.querySelectorAll('*')].some((child) => getComputedStyle(child).animationName !== 'none'));
  expect(animated, 'the skeleton has a shimmer animation to switch off').toBe(true);
  expect(await countMoving()).toBe(0);
  await page.clock.runFor(700);
  await waitForScreen(page);
  expect(await countMoving()).toBe(0);
});
