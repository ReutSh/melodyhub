import type { Locator, Page } from '@playwright/test';
import { DEMO_PORT, FAILING_PORT } from '../playwright.config';
import { axeViolations, expect, hasHorizontalScroll, test, waitForScreen } from './fixtures';

// The Opportunities hub (specs/product.md §13, specs/stage-1.md §14.5, §14.7 and branch 3 in §14.11).

const DEMO = `http://localhost:${String(DEMO_PORT)}`;
const SHOWCASE = 'Late-night jazz showcase';
const WORKSHOP = 'Home recording workshop: vocals';
const OPEN_MIC = 'Open mic at The Long Room';

const list = (page: Page) => page.getByRole('list', { name: 'Opportunities' });
/** The result count; it reads "N opportunities" once the list has loaded. */
const count = (page: Page) => page.locator('main p[role=status]');
/** Waits for the count, and returns it. */
async function loadedCount(page: Page): Promise<string> {
  await expect(count(page)).toHaveText(/^\d+ opportunit/);
  return (await count(page).textContent()) ?? '';
}
const card = (page: Page, title: string) => page.getByRole('article', { name: title });
const filtersDialog = (page: Page) => page.getByRole('dialog', { name: 'Filters' });

/** Clicks a card where a person would: its title (the stretched link covers the card). */
async function openCard(page: Page, title: string) {
  const heading = card(page, title).getByRole('heading', { level: 2 });
  await heading.scrollIntoViewIfNeeded();
  const box = await heading.boundingBox();
  if (!box) throw new Error(`no card ${title}`);
  await page.mouse.click(box.x + 8, box.y + box.height / 2);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
}

/** A response is saved once its button is usable again (it's aria-disabled while saving). */
async function saved(scope: Page | Locator, name: string) {
  await expect(scope.getByRole('button', { name })).not.toHaveAttribute('aria-disabled', 'true');
}

async function openShowcase(page: Page) {
  await page.goto('/opportunities?type=event');
  await waitForScreen(page);
  await openCard(page, SHOWCASE);
}

async function viewAs(page: Page, userId: string) {
  await page.getByRole('button', { name: 'Demo', exact: true }).click();
  const tools = page.getByRole('dialog', { name: 'Demo tools' });
  await tools.getByRole('combobox', { name: 'Viewing as' }).selectOption(userId);
  await expect(tools.getByRole('status')).toHaveText(/^Now viewing as/);
  await page.keyboard.press('Escape');
  await expect(tools).toBeHidden();
}

test.describe('the Opportunities scenario', () => {
  test('step 1: the Opportunities tab, Type: Event, the showcase, RSVP: Going', async ({ page }) => {
    await page.goto('/feed');
    await waitForScreen(page);
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Opportunities' }).click();
    await expect(page).toHaveURL(/\/opportunities$/);
    await waitForScreen(page);
    await expect(page).toHaveTitle(/^Opportunities/);
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Opportunities' })).toHaveAttribute('aria-current', 'page');

    // A phone: the filters open in a dialog.
    await page.getByRole('button', { name: 'Filters' }).click();
    await filtersDialog(page).getByRole('checkbox', { name: 'Events (all)' }).click();
    await expect(page).toHaveURL(/\/opportunities\?type=event$/);
    await filtersDialog(page).getByRole('button', { name: /^Show \d+ results?$/ }).click();
    await expect(filtersDialog(page)).toBeHidden();
    await expect(page.getByRole('button', { name: 'Filters (1)' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Remove filter: Events (all)' })).toBeVisible();
    const types = await list(page).locator('article > div:first-child > span:first-child').allTextContents();
    expect(types.length).toBeGreaterThan(0);
    expect(types.every((type) => ['Show', 'Workshop', 'Open mic'].includes(type))).toBe(true);

    await card(page, SHOWCASE).getByRole('button', { name: 'RSVP' }).click();
    await expect(card(page, SHOWCASE).getByText('Going', { exact: true })).toBeVisible();
    await expect(card(page, SHOWCASE).getByRole('button', { name: 'Not going' })).toBeFocused();
    await saved(card(page, SHOWCASE), 'Not going');

    await openCard(page, SHOWCASE);
    await expect(page.getByText('Going', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: /^Back to/ })).toHaveText('Back to Opportunities');
    await page.getByRole('link', { name: /^Back to/ }).click();
    await expect(page).toHaveURL(/\/opportunities\?type=event$/);
  });

  test('step 2: save a workshop; it stays saved', async ({ page }) => {
    await page.goto('/opportunities?type=workshop');
    await waitForScreen(page);
    const save = card(page, WORKSHOP).getByRole('button', { name: /^Save(?!d)/ });
    await expect(save).toHaveAttribute('aria-pressed', 'false');
    await save.click();
    await expect(card(page, WORKSHOP).getByRole('button', { name: /^Saved/ })).toHaveAttribute('aria-pressed', 'true');
    await openCard(page, WORKSHOP);
    await expect(page.getByRole('button', { name: /^Saved/ })).toHaveAttribute('aria-pressed', 'true');
  });

  test('step 7 (the hub part): unregister from the open mic', async ({ page }) => {
    await page.goto('/opportunities?type=open_mic');
    await waitForScreen(page);
    const openMic = card(page, OPEN_MIC);
    await expect(openMic.getByText('Registered', { exact: true })).toBeVisible();
    await openMic.getByRole('button', { name: 'Unregister' }).click();
    await expect(openMic.getByRole('button', { name: 'Register' })).toBeFocused();
    await saved(openMic, 'Register');
    await page.reload();
    await waitForScreen(page);
    await expect(card(page, OPEN_MIC).getByRole('button', { name: 'Register' })).toBeVisible();
  });
});

test.describe('with the demo tools', () => {
  test.use({ baseURL: DEMO });

  test('step 5: Marisol cancels the showcase; the people who responded are counted, and Lena sees it', async ({ page }) => {
    // Lena RSVPs first (step 1), so two people have responded.
    await openShowcase(page);
    await page.getByRole('button', { name: 'RSVP' }).click();
    await expect(page.getByText('Going', { exact: true })).toBeVisible();
    await saved(page, 'Not going');

    await viewAs(page, 'u11');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(SHOWCASE);
    await page.getByRole('link', { name: 'Manage' }).click();
    await expect(page).toHaveURL(/\/opportunities\/o11\/manage$/);
    await expect(page).toHaveTitle(new RegExp(`^Manage: ${SHOWCASE}`));
    await expect(page.getByText('2 of 40 spots filled')).toBeVisible();

    await page.getByRole('button', { name: 'Cancel event' }).click();
    const confirm = page.getByRole('dialog', { name: 'Cancel this event?' });
    await expect(confirm).toContainText('2 people will be notified.');
    expect(await axeViolations(page)).toEqual([]);
    await confirm.getByRole('textbox', { name: /^Reason/ }).fill('Venue flooded');
    await confirm.getByRole('button', { name: 'Cancel event' }).click();
    await expect(confirm).toBeHidden();
    await expect(page.locator('main [role=status]')).toHaveText('The event is cancelled');
    await expect(page.getByText(/^Cancelled by the organizer on .+: Venue flooded$/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Postpone' })).toHaveCount(0);

    await viewAs(page, 'u1');
    await page.goto(`${DEMO}/opportunities/o11`);
    await waitForScreen(page);
    await expect(page.getByText(/^Cancelled by the organizer on .+: Venue flooded$/)).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 }).locator('s')).toHaveText(SHOWCASE);
    await expect(page.getByRole('button', { name: 'Not going' })).toHaveCount(0);
  });

  test('the organizer approves, waitlists and declines; Approve fills a spot', async ({ page }) => {
    await page.goto('/feed');
    await waitForScreen(page);
    await viewAs(page, 'u11');
    await page.goto(`${DEMO}/opportunities/o18/manage`);
    await waitForScreen(page);
    await expect(page.getByText('0 of 3 spots filled')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Pending (5)' })).toBeVisible();

    await page.getByRole('button', { name: 'Approve Kofi Mensah' }).click();
    await expect(page.getByRole('heading', { name: 'Pending (4)' })).toBeFocused();
    await expect(page.getByText('1 of 3 spots filled')).toBeVisible();
    await page.getByRole('button', { name: 'Waitlist Sofia Reyes' }).click();
    await expect(page.getByRole('heading', { name: 'Pending (3)' })).toBeVisible();

    await expect(page.getByRole('region', { name: 'People' })).not.toHaveAttribute('aria-busy', 'true');
    await page.getByRole('link', { name: /^Confirmed/ }).click();
    await expect(page).toHaveURL(/\?tab=confirmed$/);
    await expect(page.getByRole('link', { name: /^Confirmed/ })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('link', { name: 'Kofi Mensah' })).toBeVisible();

    // Saved: a refresh shows the same.
    await page.reload();
    await waitForScreen(page);
    await expect(page.getByRole('heading', { name: 'Confirmed (1)' })).toBeVisible();
    expect(await hasHorizontalScroll(page)).toBe(false);
    expect(await axeViolations(page)).toEqual([]);
  });

  test('editing the date of an event with people asks first, then saves as a postponement', async ({ page }) => {
    await page.goto('/feed');
    await waitForScreen(page);
    await viewAs(page, 'u11');
    await page.goto(`${DEMO}/opportunities/o11/edit`);
    await waitForScreen(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Edit opportunity');
    // The type is locked: only the event's own card is shown.
    await expect(page.getByText('The type can’t change once it’s published.')).toBeVisible();
    await expect(page.getByRole('radio', { name: /^Gig/ })).toHaveCount(0);
    const date = page.getByLabel('Date', { exact: true });
    const next = new Date(Date.parse(`${await date.inputValue()}T12:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10);
    await date.fill(next);
    await page.getByRole('button', { name: 'Save changes' }).click();
    const ask = page.getByRole('dialog', { name: 'Change the date?' });
    await ask.getByRole('button', { name: 'Save as a postponement' }).click();
    await expect(page).toHaveURL(/\/opportunities\/o11$/);
    await expect(page.getByText('Your changes are saved')).toBeVisible();
    await expect(page.getByText('Postponed', { exact: true })).toBeVisible();
    await expect(page.getByText(/^Moved from .+ to .+/)).toBeVisible();
  });
});

test.describe('filters in the URL', () => {
  test('survive Back, Forward and a refresh', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/opportunities');
    await waitForScreen(page);
    const all = await loadedCount(page);
    const filters = page.getByRole('region', { name: 'Filters' });

    // A click, not check(): the box follows the URL, which updates just after.
    await filters.getByRole('checkbox', { name: 'Events (all)' }).click();
    await expect(page).toHaveURL(/\?type=event$/);
    await filters.getByRole('combobox', { name: 'Genre' }).selectOption('jazz');
    await expect(page).toHaveURL(/\?type=event&genre=jazz$/);
    await expect(count(page)).not.toHaveText(all);
    const narrowed = await loadedCount(page);

    await page.goBack();
    await expect(page).toHaveURL(/\?type=event$/);
    await expect(filters.getByRole('combobox', { name: 'Genre' })).toHaveValue('');
    await expect(filters.getByRole('checkbox', { name: 'Events (all)' })).toBeChecked();
    await page.goBack();
    await expect(page).toHaveURL(/\/opportunities$/);
    await expect(filters.getByRole('checkbox', { name: 'Events (all)' })).not.toBeChecked();
    await expect(count(page)).toHaveText(all);

    await page.goForward();
    await page.goForward();
    await expect(page).toHaveURL(/\?type=event&genre=jazz$/);
    await page.reload();
    await waitForScreen(page);
    await expect(filters.getByRole('checkbox', { name: 'Events (all)' })).toBeChecked();
    await expect(filters.getByRole('combobox', { name: 'Genre' })).toHaveValue('jazz');
    await expect(count(page)).toHaveText(narrowed);

    // A chip removes one filter; "Clear all" the rest.
    await page.getByRole('button', { name: 'Remove filter: Events (all)' }).click();
    await expect(page).toHaveURL(/\?genre=jazz$/);
    await page.getByRole('button', { name: 'Clear all' }).click();
    await expect(page).toHaveURL(/\/opportunities$/);
  });

  test('a search and a sort are in the URL too; nothing found offers to clear the search', async ({ page }) => {
    await page.goto('/opportunities');
    await waitForScreen(page);
    await page.getByRole('searchbox', { name: 'Search opportunities' }).fill('zzzz no such thing');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\?q=zzzz/);
    await expect(page.getByText('No opportunities match these filters')).toBeVisible();
    await expect(count(page)).toHaveText('0 opportunities');
    // Only a search is active, so the empty state offers to clear it.
    await page.getByRole('button', { name: 'Clear search' }).click();
    await expect(list(page)).toBeVisible();
    await page.getByRole('combobox', { name: 'Sort' }).selectOption('newest');
    await expect(page).toHaveURL(/\?sort=newest$/);
  });

  test('past ones are hidden until "Show past"', async ({ page }) => {
    await page.goto('/opportunities');
    await waitForScreen(page);
    await expect(list(page).getByText('Date passed')).toHaveCount(0);
    await page.goto('/opportunities?past=1');
    await waitForScreen(page);
    await expect(list(page).getByText('Date passed').first()).toBeVisible();
  });
});

test.describe('organizer-only routes', () => {
  for (const route of ['manage', 'edit']) {
    test(`${route} refuses anyone but the organizer`, async ({ page }) => {
      // o18 is Marisol's; the default user is Lena.
      await page.goto(`/opportunities/o18/${route}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Only the organizer can manage this opportunity');
      await expect(page.getByRole('button', { name: /^Approve/ })).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Save changes' })).toHaveCount(0);
      await page.getByRole('link', { name: 'Go to the opportunity' }).click();
      await expect(page).toHaveURL(/\/opportunities\/o18$/);
    });
  }

  test('the organizer’s own links aren’t on other people’s opportunities', async ({ page }) => {
    await page.goto('/opportunities/o18');
    await waitForScreen(page);
    await expect(page.getByRole('link', { name: /^Manage/ })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Edit' })).toHaveCount(0);
  });
});

test.describe('when saving fails', () => {
  test.use({ baseURL: `http://localhost:${String(FAILING_PORT)}` });

  test('an RSVP, an unregister and a save roll back with a message', async ({ page }) => {
    await page.goto('/opportunities?type=event');
    await waitForScreen(page);
    const showcase = card(page, SHOWCASE);
    await showcase.getByRole('button', { name: 'RSVP' }).click();
    await expect(showcase.getByText('Couldn’t save your response. Try again.')).toBeVisible();
    await expect(showcase.getByRole('button', { name: 'RSVP' })).toBeVisible();
    await expect(showcase.getByText('1 of 40 spots filled')).toBeVisible();

    const openMic = card(page, OPEN_MIC);
    await openMic.getByRole('button', { name: 'Unregister' }).click();
    await expect(openMic.getByText('Couldn’t save your response. Try again.')).toBeVisible();
    await expect(openMic.getByRole('button', { name: 'Unregister' })).toBeVisible();

    const workshop = card(page, WORKSHOP);
    await workshop.getByRole('button', { name: /^Save(?!d)/ }).click();
    await expect(workshop.getByText('Couldn’t save. Try again.')).toBeVisible();
    await expect(workshop.getByRole('button', { name: /^Save(?!d)/ })).toHaveAttribute('aria-pressed', 'false');
  });
});
