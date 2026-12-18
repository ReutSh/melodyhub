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
  '/opportunities',
  '/opportunities?type=event',
  '/opportunities/o14',
  '/opportunities/o15',
  '/opportunities/o20',
  '/opportunities/o18/manage',
  '/opportunities/o18/edit',
  '/messages',
  '/messages/cv-kofi',
  '/messages/cv-sam',
  '/messages/cv-collective',
  '/messages/nope',
  '/settings/privacy',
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

test('every Tab stop on the create form has a visible focus ring, date and time segments included', async ({ page }) => {
  await page.goto('/opportunities/new');
  await waitForScreen(page);
  await page.getByRole('radio', { name: /^Gig/ }).check();
  await page.getByRole('radio', { name: 'Yes, it’s paid' }).check();
  await page.getByRole('heading', { level: 1 }).click(); // start tabbing from the top
  const problems: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < 70; i++) {
    await page.keyboard.press('Tab');
    const stop = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      // A date or time input that has focus but doesn't match :focus means its calendar or clock icon
      // (inside the browser's own shadow tree) has it: Chrome draws its own ring there (checked by screenshot).
      if (el.matches('input[type=date], input[type=time]') && !el.matches(':focus')) return null;
      const ring = (style: CSSStyleDeclaration) => style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2;
      // The type cards' radios are invisible: the card around them shows the ring.
      const card = el.matches('input[type=radio]') ? el.closest('label') : null;
      const visible = ring(getComputedStyle(el)) || (card !== null && ring(getComputedStyle(card)));
      return { id: el.id || el.textContent.trim().slice(0, 30), visible };
    });
    if (!stop) continue;
    seen.add(stop.id);
    if (!stop.visible) problems.push(stop.id);
  }
  expect(seen.has('opportunity-eventDate') && seen.has('opportunity-startTime'), 'reached the date and time inputs').toBe(true);
  expect(seen.has('Publish opportunity'), 'reached the Publish button, the last stop of the form').toBe(true);
  expect(problems).toEqual([]);
});
