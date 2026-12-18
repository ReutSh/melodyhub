import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { DEMO_PORT } from '../playwright.config';
import { axeViolations, expect, hasHorizontalScroll, test, waitForScreen } from './fixtures';

// Calendars (specs/product.md §14, specs/stage-1.md §14.6, §14.9 and branch 4 in §14.11).

const DEMO = `http://localhost:${String(DEMO_PORT)}`;
const SHOWCASE = 'Late-night jazz showcase';
const WORKSHOP = 'Home recording workshop: vocals';
const OPEN_MIC = 'Open mic at The Long Room';

const calendar = (page: Page, name = 'Opportunities calendar') => page.getByRole('region', { name });
/** An item's start (not its deadline, whose name starts "Due"). */
const item = (page: Page, title: string, name?: string) =>
  calendar(page, name).getByRole('link', { name: new RegExp(`^(?!Due ).*?(Cancelled: )?${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`) });
/** Saved once the button is usable again (aria-disabled while saving). */
async function settled(page: Page, name: string | RegExp) {
  await expect(page.getByRole('button', { name })).not.toHaveAttribute('aria-disabled', 'true');
}

async function viewAs(page: Page, userId: string) {
  await page.getByRole('button', { name: 'Demo', exact: true }).click();
  const tools = page.getByRole('dialog', { name: 'Demo tools' });
  await tools.getByRole('combobox', { name: 'Viewing as' }).selectOption(userId);
  await expect(tools.getByRole('status')).toHaveText(/^Now viewing as/);
  await page.keyboard.press('Escape');
  await expect(tools).toBeHidden();
}

/** Steps through the months, from this one, until the item shows. */
async function findInMonth(page: Page, title: string) {
  const today = page.getByRole('button', { name: 'Today' });
  if ((await today.getAttribute('aria-disabled')) !== 'true') {
    await today.click();
    await expect(today).toHaveAttribute('aria-disabled', 'true');
    await expect(page.locator('main [aria-busy=true]')).toHaveCount(0);
  }
  for (let i = 0; i < 4; i += 1) {
    if ((await item(page, title).count()) > 0) return;
    const grid = page.getByRole('grid');
    const before = await grid.getAttribute('aria-labelledby').then((id) => page.locator(`#${id ?? ''}`).textContent());
    await page.getByRole('button', { name: 'Next month' }).click();
    await expect(page.getByRole('heading', { level: 2 }).first()).not.toHaveText(before ?? '');
    await expect(page.locator('main [aria-busy=true]')).toHaveCount(0);
  }
  throw new Error(`${title} isn't in the next months`);
}

test.describe('the Opportunities and calendars scenario', () => {
  test.use({ baseURL: DEMO });

  test('steps 1–9: RSVP, save, both calendars, a cancellation, unregister, export, refresh and reset', async ({ page }) => {
    test.setTimeout(90_000);
    // 1. Opportunities → Type: Event → the showcase → RSVP: Going.
    await page.goto('/opportunities?type=event');
    await waitForScreen(page);
    // Where a person clicks: the card's title (its stretched link covers the card).
    const heading = page.getByRole('article', { name: SHOWCASE }).getByRole('heading', { level: 2 });
    await heading.scrollIntoViewIfNeeded();
    const box = await heading.boundingBox();
    if (!box) throw new Error('no showcase card');
    await page.mouse.click(box.x + 8, box.y + box.height / 2);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(SHOWCASE);
    await page.getByRole('button', { name: 'RSVP' }).click();
    await expect(page.getByText('Going', { exact: true })).toBeVisible();
    await settled(page, 'Not going');

    // 2. A workshop → Save.
    await page.goto('/opportunities/o12');
    await waitForScreen(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(WORKSHOP);
    await page.getByRole('button', { name: /^Save(?!d)/ }).click();
    await expect(page.getByRole('button', { name: /^Saved/ })).toHaveAttribute('aria-pressed', 'true');
    await settled(page, /^Saved/);

    // 3. The general calendar, from the hub: month view, then agenda.
    await page.goto('/opportunities');
    await waitForScreen(page);
    // The Calendar tab.
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Calendar' }).click();
    await expect(page).toHaveURL(/\/opportunities\/calendar$/);
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Calendar' })).toHaveAttribute('aria-current', 'page');
    await expect(page).toHaveTitle(/^Calendar/);
    await waitForScreen(page);
    // A phone: agenda is the default.
    await expect(page.getByRole('button', { name: 'Agenda', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Month', exact: true }).click();
    await expect(page).toHaveURL(/view=month/);
    await findInMonth(page, SHOWCASE);
    await expect(item(page, SHOWCASE)).toHaveAttribute('href', '/opportunities/o11');
    await findInMonth(page, WORKSHOP);
    await page.getByRole('button', { name: 'Agenda', exact: true }).click();
    await expect(item(page, WORKSHOP)).toBeVisible();

    // 4. My Calendar: the show is Going, the workshop Saved.
    await page.goto('/me/calendar');
    await waitForScreen(page);
    await expect(page).toHaveTitle(/^My Calendar/);
    await expect(item(page, SHOWCASE, 'My Calendar')).toContainText('Going');
    await expect(item(page, WORKSHOP, 'My Calendar')).toContainText('Saved');
    await expect(item(page, OPEN_MIC, 'My Calendar')).toContainText('Registered');

    // 5. Marisol cancels the showcase: "Venue flooded".
    await viewAs(page, 'u11');
    await page.goto('/opportunities/o11/manage');
    await waitForScreen(page);
    await page.getByRole('button', { name: 'Cancel event' }).click();
    const confirm = page.getByRole('dialog', { name: 'Cancel this event?' });
    await expect(confirm).toContainText('2 people will be notified.');
    await confirm.getByRole('textbox', { name: /^Reason/ }).fill('Venue flooded');
    await confirm.getByRole('button', { name: 'Cancel event' }).click();
    await expect(page.locator('main [role=status]')).toHaveText('The event is cancelled');

    // 6. Lena's My Calendar: crossed out, with the reason.
    await viewAs(page, 'u1');
    await page.goto('/me/calendar');
    await waitForScreen(page);
    const showcase = item(page, SHOWCASE, 'My Calendar');
    await expect(showcase.locator('s')).toHaveText(SHOWCASE);
    await expect(showcase).toHaveAccessibleName(new RegExp(`Cancelled: ${SHOWCASE}`));
    await expect(showcase).toContainText('Cancelled by the organizer: Venue flooded');
    await expect(page.getByRole('button', { name: `Remove ${SHOWCASE} from My Calendar` })).toBeVisible();

    // 7. The open mic → Unregister: it leaves My Calendar.
    await item(page, OPEN_MIC, 'My Calendar').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(OPEN_MIC);
    await page.getByRole('button', { name: 'Unregister' }).click();
    await settled(page, 'Register');
    await page.getByRole('link', { name: /^Back to/ }).click();
    await expect(page).toHaveURL(/\/me\/calendar$/);
    await waitForScreen(page);
    await expect(item(page, WORKSHOP, 'My Calendar')).toBeVisible();
    await expect(item(page, OPEN_MIC, 'My Calendar')).toHaveCount(0);

    // 8. Export my calendar, and one item's file from its page.
    const mine = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export my calendar' }).click();
    const mineFile = await mine;
    expect(mineFile.suggestedFilename()).toBe('melodyhub-my-calendar.ics');
    const ics = await readFile(await mineFile.path(), 'utf8');
    expect(ics).toMatch(/^BEGIN:VCALENDAR/);
    expect(ics).toContain('UID:o11@melodyhub');
    expect(ics).toContain(`SUMMARY:Cancelled: ${SHOWCASE}`);
    expect(ics).toContain('STATUS:CANCELLED');
    expect(ics).toContain('UID:o12@melodyhub');
    expect(ics).not.toContain('UID:o13@melodyhub');
    await expect(page.getByRole('status').filter({ hasText: 'Downloaded melodyhub-my-calendar.ics' })).toBeVisible();

    await page.goto('/opportunities/o12');
    await waitForScreen(page);
    const one = page.waitForEvent('download');
    await page.getByRole('button', { name: /^Add to calendar/ }).click();
    const oneFile = await one;
    expect(oneFile.suggestedFilename()).toBe('melodyhub-home-recording-workshop-vocals.ics');
    const single = await readFile(await oneFile.path(), 'utf8');
    // Its date and its registration deadline.
    expect(single.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(single).toContain(`SUMMARY:${WORKSHOP}`);
    expect(single).toContain(`SUMMARY:Deadline: Register for ${WORKSHOP}`);
    await expect(page.getByText('Downloaded. Open the file to add it to your calendar app.')).toBeVisible();

    // 9. A refresh keeps it all; Reset demo data brings back the seed.
    await page.goto('/me/calendar');
    await waitForScreen(page);
    await page.reload();
    await waitForScreen(page);
    await expect(item(page, SHOWCASE, 'My Calendar')).toContainText('Cancelled by the organizer: Venue flooded');
    await expect(item(page, WORKSHOP, 'My Calendar')).toContainText('Saved');
    await expect(item(page, OPEN_MIC, 'My Calendar')).toHaveCount(0);

    await page.getByRole('button', { name: 'Demo', exact: true }).click();
    const tools = page.getByRole('dialog', { name: 'Demo tools' });
    await tools.getByRole('button', { name: 'Reset demo data…' }).click();
    await tools.getByRole('button', { name: 'Reset demo data', exact: true }).click();
    await expect(tools.getByRole('status')).toHaveText('Demo data reset');
    await page.keyboard.press('Escape');
    await page.reload();
    await waitForScreen(page);
    await expect(item(page, OPEN_MIC, 'My Calendar')).toContainText('Registered');
    await expect(item(page, SHOWCASE, 'My Calendar')).toHaveCount(0);
    await expect(item(page, WORKSHOP, 'My Calendar')).toHaveCount(0);
  });
});

test.describe('the calendar by keyboard', () => {
  test('month: arrows move between days, Page Down changes the month; Enter opens an item', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 900 });
    await page.goto('/opportunities/calendar');
    await waitForScreen(page);
    // From 768px, month is the default.
    await expect(page.getByRole('button', { name: 'Month', exact: true })).toHaveAttribute('aria-pressed', 'true');
    const title = await page.getByRole('heading', { level: 2 }).textContent();

    const today = page.locator('td[aria-current="date"]');
    await today.focus();
    const day = await today.getAttribute('data-day');
    await page.keyboard.press('ArrowRight');
    const next = page.locator('td:focus');
    await expect(next).toHaveAttribute('data-day', /\d{4}-\d{2}-\d{2}/);
    expect(await next.getAttribute('data-day')).not.toBe(day);
    await page.keyboard.press('PageDown');
    await expect(page.getByRole('heading', { level: 2 })).not.toHaveText(title ?? '');
    await expect(page).toHaveURL(/date=\d{4}-\d{2}-\d{2}/);
    await expect(page.locator('td:focus')).toHaveCount(1);
    await page.keyboard.press('PageUp');
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(title ?? '');

    // Tab from a day with items reaches its first item; Enter opens it.
    const busy = page.locator('td[role=gridcell]:has(a)').first();
    await busy.click({ position: { x: 4, y: 4 } });
    await expect(busy).toBeFocused();
    await page.keyboard.press('Tab');
    const link = busy.getByRole('link').first();
    await expect(link).toBeFocused();
    const href = await link.getAttribute('href');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`${href ?? ''}$`));
  });

  test('week and agenda by keyboard; the view and date survive a refresh', async ({ page }) => {
    await page.goto('/opportunities/calendar');
    await waitForScreen(page);
    await expect(page.getByRole('button', { name: 'Agenda', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Week', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/view=week/);
    await expect(page.getByRole('list', { name: 'Days of the week' }).getByRole('heading', { level: 3 })).toHaveCount(7);
    await page.getByRole('button', { name: 'Next week' }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/date=/);
    const heading = await page.getByRole('heading', { level: 2 }).textContent();
    await page.reload();
    await waitForScreen(page);
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(heading ?? '');
    await expect(page.getByRole('button', { name: 'Week', exact: true })).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('notices, layout and accessibility', () => {
  test('My Calendar: Upcoming and Past, labels, a postponed item’s notice', async ({ page }) => {
    await page.goto('/me/calendar');
    await waitForScreen(page);
    const mine = calendar(page, 'My Calendar');
    await expect(mine.getByText(/^Moved from /).first()).toBeVisible();
    await expect(mine.getByText(/^Cancelled by the organizer/).first()).toBeVisible();

    await page.getByRole('button', { name: 'Going', exact: true }).click();
    await expect(page).toHaveURL(/label=going/);
    await expect(mine.getByRole('link').first()).toBeVisible();
    const labels = await mine.locator('a [class*=label-]').allTextContents();
    expect(labels.length).toBeGreaterThan(0);
    expect(labels.every((l) => l === 'Going')).toBe(true);
    await page.getByRole('button', { name: 'Going', exact: true }).click();

    await page.getByRole('button', { name: 'Past' }).click();
    await expect(page).toHaveURL(/period=past/);
    await expect(mine.getByRole('link').first()).toBeVisible();
    expect(await hasHorizontalScroll(page)).toBe(false);
    expect(await axeViolations(page)).toEqual([]);
  });

  test('Remove from My Calendar: the item goes, focus moves to its day, and it stays removed', async ({ page }) => {
    await page.goto('/me/calendar');
    await waitForScreen(page);
    const rooftop = page.getByRole('button', { name: /^Remove Rooftop .* from My Calendar$/ });
    const name = (await rooftop.getAttribute('aria-label')) ?? '';
    const title = name.replace(/^Remove | from My Calendar$/g, '');
    await rooftop.click();
    await expect(page.getByRole('status').filter({ hasText: `Removed ${title} from My Calendar` })).toBeVisible();
    await expect(item(page, title, 'My Calendar')).toHaveCount(0);
    await expect(page.locator(':focus')).toHaveAttribute('data-heading', /.+/);
    await page.waitForTimeout(800); // the write lands after the simulated latency
    await page.reload();
    await waitForScreen(page);
    await expect(item(page, title, 'My Calendar')).toHaveCount(0);
  });

  test('the general calendar: a postponed "to be announced" item is listed last in the agenda', async ({ page }) => {
    await page.goto('/opportunities/calendar?type=jam');
    await waitForScreen(page);
    const groups = calendar(page).getByRole('heading', { level: 3 });
    await expect(groups.last()).toHaveText('Date to be announced');
    await expect(calendar(page).getByText('Postponed: new date to be announced').first()).toBeVisible();
  });

  for (const width of [320, 375, 768, 1440]) {
    test(`no sideways scroll, and no axe violations, at ${String(width)}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ['/opportunities/calendar', '/opportunities/calendar?view=week', '/me/calendar']) {
        await page.goto(path);
        await waitForScreen(page);
        expect(await hasHorizontalScroll(page), path).toBe(false);
        expect(await axeViolations(page), path).toEqual([]);
      }
    });
  }
});
