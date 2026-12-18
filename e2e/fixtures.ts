import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type Page } from '@playwright/test';

// Placeholder media comes from these hosts. Their hiccups aren't app errors.
const EXTERNAL_MEDIA = /soundhelix\.com|mozilla\.net|picsum\.photos|pravatar\.cc|unsplash\.com/;

/** Every test fails if the page logs an error or throws, apart from external media hosts. */
export const test = base.extend<{ consoleErrors: string[] }>({
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(String(error)));
      page.on('console', (message) => {
        if (message.type() === 'error' && !EXTERNAL_MEDIA.test(message.location().url)) {
          errors.push(message.text());
        }
      });
      await use(errors);
      expect(errors, 'console errors').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Waits until a screen has loaded its data (an article, a section heading, a form, a message list, or a not-found page). */
export async function waitForScreen(page: Page): Promise<void> {
  // The hub's search form is there at once; its list comes with the data.
  if (new URL(page.url()).pathname === '/opportunities') {
    await page.locator('main ol[aria-label="Opportunities"]').or(page.getByText('No opportunities match these filters')).first().waitFor();
    return;
  }
  // A calendar screen: once its calendar (or My Calendar's empty state) is there.
  if (new URL(page.url()).pathname.endsWith('/calendar')) {
    await page.locator('main section[aria-label$="alendar"]').or(page.getByText('Save or join an opportunity to see it here.')).first().waitFor();
    return;
  }
  await page.locator('main article, main h2, main form, main ol[aria-label^="Messages with"], #not-found-title, #organizer-only-title').first().waitFor();
}

/** WCAG 2.0–2.2 A/AA plus best practices. */
export async function axeViolations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  return results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

export async function hasHorizontalScroll(page: Page): Promise<boolean> {
  return page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
}
