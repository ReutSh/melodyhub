import type { Page } from '@playwright/test';
import { FAILING_PORT } from '../playwright.config';
import { axeViolations, expect, hasHorizontalScroll, test, waitForScreen } from './fixtures';

// Musician Opportunities (specs/stage-1-improvements.md §8).

/**
 * A fixed "now", so dates in the form and the "Date passed" badge don't depend on the real date.
 * The demo data is seeded on the first visit, with dates relative to this (specs/stage-1.md §14.2).
 */
const NOW = new Date('2027-01-05T10:00:00');

const backLink = (page: Page) => page.getByRole('link', { name: /^Back to / });
const publish = (page: Page) => page.getByRole('button', { name: /^Publish/ });
const createLink = (page: Page) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Create an Opportunity' });

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(NOW);
});

test.describe('in the feed', () => {
  test('opportunity cards open their page; the call to action and author link don’t', async ({ page }) => {
    await page.goto('/feed');
    await waitForScreen(page);
    const card = page.getByRole('article', { name: 'Sub drummer for two UK club shows' });
    await expect(card.getByText('Replacement', { exact: true })).toBeVisible();

    // Applying asks for an optional message, in a dialog.
    await card.getByRole('button', { name: 'Apply to sub' }).click();
    const apply = page.getByRole('dialog', { name: 'Apply to sub: Sub drummer for two UK club shows' });
    await apply.getByRole('textbox', { name: /^Message to/ }).fill('I know the set.');
    await apply.getByRole('button', { name: 'Send application' }).click();
    await expect(apply).toBeHidden();
    await expect(card.getByText('Applied · Pending')).toBeVisible();
    await expect(card.getByRole('button', { name: 'Withdraw application' })).toBeFocused();
    await expect(page).toHaveURL(/\/feed$/);

    const box = await card.boundingBox();
    if (!box) throw new Error('no card');
    await page.mouse.click(box.x + box.width - 12, box.y + box.height / 2);
    await expect(page).toHaveURL(/\/opportunities\/o7$/);
    await expect(page).toHaveTitle(/^Sub drummer for two UK club shows/);
    await expect(backLink(page)).toHaveText('Back to the feed');
    // The response was saved: the page shows it too.
    await expect(page.getByText('Applied · Pending')).toBeVisible();
  });

  test('after the event date: a "Date passed" badge, and no button', async ({ page }) => {
    // Seeded on Jan 5, o5 (the Monday jam in Berlin) is on the first Monday at least 26 days later:
    // Feb 1. Come back on Feb 2: the saved demo keeps its dates, so the jam is now in the past.
    await page.goto('/opportunities/o5');
    await waitForScreen(page);
    await expect(page.getByText('Date passed')).toHaveCount(0);
    await page.clock.setFixedTime(new Date('2027-02-02T10:00:00'));
    await page.reload();
    await waitForScreen(page);
    await expect(page.getByText('Date passed')).toBeVisible();
    await expect(page.getByText('This date has passed')).toBeVisible();
    await expect(page.locator('main article').getByRole('button', { name: /Join the jam|Unregister/ })).toHaveCount(0);
  });

  test('an unknown opportunity shows Not Found inside the layout', async ({ page }) => {
    await page.goto('/opportunities/nope');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('We couldn’t find that opportunity');
    await expect(page).toHaveTitle(/^Not found/);
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  });
});

test.describe('the Create an Opportunity entry', () => {
  test('mobile: a tab after Feed; desktop: a highlighted button at the end', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto('/feed');
    await waitForScreen(page);
    const nav = page.getByRole('navigation', { name: 'Main' });
    // Phones show "Explore"; the tab is named "Explore Opportunities" there.
    await expect(nav.getByRole('link')).toHaveText(['Feed', /Explore/, 'Calendar', 'Create an Opportunity', /Messages/, 'Profile']);
    await expect(nav.getByRole('link', { name: 'Explore Opportunities', exact: true })).toBeVisible();
    await expect(createLink(page)).toHaveCount(1);

    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(nav.getByRole('link')).toHaveText(['Feed', /Opportunities$/, 'Calendar', /Messages/, 'Profile', 'Create an Opportunity']);
    await expect(nav.getByRole('link', { name: 'Opportunities', exact: true })).toBeVisible();
    await expect(createLink(page)).toHaveCount(1);
  });

  test('opened from a profile, the form’s Back link returns there', async ({ page }) => {
    await page.goto('/users/u5');
    await waitForScreen(page);
    await createLink(page).click();
    await expect(page).toHaveURL(/\/opportunities\/new$/);
    await expect(page).toHaveTitle(/^Create an Opportunity/);
    await expect(createLink(page)).toHaveAttribute('aria-current', 'page');
    await expect(backLink(page)).toHaveText('Back to Aiko Tanaka’s profile');
    await backLink(page).click();
    await expect(page).toHaveURL(/\/users\/u5$/);
  });

  test('Create on the form itself keeps the form’s context', async ({ page }) => {
    await page.goto('/users/u5');
    await waitForScreen(page);
    await createLink(page).click();
    await expect(backLink(page)).toHaveText('Back to Aiko Tanaka’s profile');
    await createLink(page).click();
    await expect(backLink(page)).toHaveText('Back to Aiko Tanaka’s profile');
  });

  test('opened directly, the form’s Back link goes to the feed', async ({ page }) => {
    await page.goto('/opportunities/new');
    await waitForScreen(page);
    await expect(backLink(page)).toHaveText('Back to the feed');
  });
});

/** Fills what every type shares. */
async function fillCommon(page: Page, { title, location, musicians }: { title: string; location: string; musicians: string }) {
  await page.getByRole('textbox', { name: 'Title' }).fill(title);
  await page.locator('#opportunity-description').fill('A friendly evening of music. Charts and directions sent in advance.');
  await page.locator('#opportunity-location').fill(location);
  await page.locator('#opportunity-musiciansNeeded').fill(musicians);
}

const TYPES = [
  {
    type: 'Gig',
    fill: async (page: Page) => {
      await fillCommon(page, { title: 'Pianist for a hotel brunch', location: 'Grand Hotel, Lisbon', musicians: '1' });
      await page.getByLabel('Date').fill('2027-02-14');
      await page.getByLabel('Start time').fill('11:00');
      await page.getByLabel('End time').fill('14:00');
      await page.getByRole('textbox', { name: 'Instruments or roles' }).fill('piano');
      await page.getByRole('radio', { name: 'Yes, it’s paid' }).check();
      await page.getByRole('textbox', { name: 'Amount' }).fill('180');
      await page.getByRole('combobox', { name: 'Currency' }).selectOption('EUR');
      await page.getByRole('combobox', { name: 'How it’s paid' }).selectOption('flat-fee');
    },
    facts: ['Sun, Feb 14 · 11:00 AM–2:00 PM', 'Grand Hotel, Lisbon', '1 musicianpiano', 'Paid · €180 flat fee'],
  },
  {
    type: 'Collaboration',
    fill: async (page: Page) => {
      await fillCommon(page, { title: 'Co-writer for a folk album', location: 'Remote', musicians: '2' });
      await page.getByRole('textbox', { name: 'Skills or instruments' }).fill('songwriting, banjo');
      await page.getByRole('textbox', { name: 'Genres' }).fill('folk, Americana');
      await page.getByRole('radio', { name: 'No, unpaid' }).check();
      await page.getByRole('radio', { name: 'Email' }).check();
      await page.getByRole('textbox', { name: 'Email address' }).fill('writer@example.com');
    },
    facts: ['Flexible dates', 'Remote', '2 collaboratorssongwritingbanjo', 'Unpaid', 'folkAmericana'],
  },
  {
    type: 'Jam session',
    fill: async (page: Page) => {
      await fillCommon(page, { title: 'Late-night blues jam', location: 'The Back Room, Chicago', musicians: '10' });
      await page.getByLabel('Date').fill('2027-01-31');
      await page.getByLabel('Start time').fill('22:00');
      // An earlier end time is the next day: an overnight jam (the owner's decision, 2026-12-21).
      await page.getByLabel('End time').fill('01:00');
      await expect(page.getByText('Ends the next day')).toBeVisible();
      await page.getByRole('textbox', { name: 'Genres' }).fill('blues');
      await page.getByRole('textbox', { name: /^Participation fee/ }).fill('5');
    },
    facts: ['Sun, Jan 31 · 10:00 PM–1:00 AM', 'The Back Room, Chicago', '10 participants · All instruments welcome', 'Fee · $5', 'blues'],
  },
  {
    type: 'Replacement',
    fill: async (page: Page) => {
      await fillCommon(page, { title: 'Bass sub for a wedding', location: 'Rose Hall, Haifa', musicians: '1' });
      await page.getByLabel('Date').fill('2027-03-07');
      await page.getByLabel('Start time').fill('19:30');
      await page.getByRole('textbox', { name: 'Instrument or role being replaced' }).fill('bass');
      await page.getByRole('textbox', { name: 'Original gig details' }).fill('Two sets of covers; charts in advance.');
      await page.getByRole('textbox', { name: 'Amount' }).fill('900');
      await page.getByRole('combobox', { name: 'Currency' }).selectOption('ILS');
      await page.getByRole('combobox', { name: 'How it’s paid' }).selectOption('per-performance');
      await page.getByRole('radio', { name: 'Phone' }).check();
      await page.getByRole('textbox', { name: 'Phone number' }).fill('+972 4 555 0199');
    },
    facts: ['Paid · ₪900 per performance', 'Sun, Mar 7 · 7:30 PM', 'Rose Hall, Haifa', '1 replacement · Bass'],
  },
] as const;

test.describe('publishing', () => {
  for (const { type, fill, facts } of TYPES) {
    test(`${type}: publish, confirm, then Back returns to where the form was opened`, async ({ page }) => {
      await page.goto('/feed');
      await waitForScreen(page);
      await createLink(page).click();
      await page.getByRole('radio', { name: new RegExp(`^${type}`) }).check();
      await fill(page);
      await publish(page).click();

      await expect(page).toHaveURL(/\/opportunities\/o-new-/);
      await expect(page.getByRole('status').filter({ hasText: 'Your opportunity is published' })).toBeVisible();
      const heading = page.getByRole('heading', { level: 1 });
      await expect(heading).toBeFocused();
      await expect(page.locator('main article dd')).toHaveText([...facts]);
      // The organizer manages and edits it, rather than responding.
      await expect(page.getByRole('link', { name: 'Manage' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Edit' })).toBeVisible();
      await expect(page.getByRole('button', { name: /^Save/ })).toHaveCount(0);
      await expect(backLink(page)).toHaveText('Back to the feed');

      // The form's history entry was replaced: Back goes to the feed, where the new opportunity is first.
      const title = await heading.textContent();
      await backLink(page).click();
      await expect(page).toHaveURL(/\/feed$/);
      await waitForScreen(page);
      await expect(page.locator('main article').first().getByRole('heading', { level: 2 })).toHaveText(title ?? '');
    });
  }

  test('opened from another opportunity: Back returns there, and the message stays with the new one only', async ({ page }) => {
    await page.goto('/opportunities/o3');
    await waitForScreen(page);
    await createLink(page).click();
    await expect(backLink(page)).toHaveText('Back to this opportunity');
    await page.getByRole('radio', { name: /^Gig/ }).check();
    await TYPES[0].fill(page);
    await publish(page).click();
    await expect(page.getByText('Your opportunity is published')).toBeVisible();
    await expect(backLink(page)).toHaveText('Back to this opportunity');

    await backLink(page).click();
    await expect(page).toHaveURL(/\/opportunities\/o3$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Remote: vocalist for a lo-fi EP');
    await expect(page.getByText('Your opportunity is published')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).not.toBeFocused();

    await page.goForward();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pianist for a hotel brunch');
    await expect(page.getByText('Your opportunity is published')).toHaveCount(0);
  });

  test('leaving while publishing doesn’t pull you back to the new opportunity', async ({ page }) => {
    await page.goto('/opportunities/new');
    await waitForScreen(page);
    await page.getByRole('radio', { name: /^Gig/ }).check();
    await TYPES[0].fill(page);
    await publish(page).click();
    await expect(publish(page)).toHaveText('Publishing…');
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Feed' }).click();
    await waitForScreen(page);
    // Longer than the save takes (at most 700 ms).
    await page.waitForTimeout(1000);
    await expect(page).toHaveURL(/\/feed$/);
  });

  test('the published message isn’t shown again on Back/Forward', async ({ page }) => {
    await page.goto('/feed');
    await waitForScreen(page);
    await createLink(page).click();
    await page.getByRole('radio', { name: /^Gig/ }).check();
    await TYPES[0].fill(page);
    await publish(page).click();
    await expect(page.getByText('Your opportunity is published')).toBeVisible();
    await page.goBack();
    await waitForScreen(page);
    await page.goForward();
    await waitForScreen(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pianist for a hotel brunch');
    await expect(page.getByText('Your opportunity is published')).toHaveCount(0);
  });

  test('errors: a focused summary whose links reach each field', async ({ page }) => {
    await page.goto('/opportunities/new');
    await waitForScreen(page);
    await page.getByRole('radio', { name: /^Collaboration/ }).check();
    await publish(page).click();
    const summary = page.locator('[aria-labelledby=opportunity-error-summary-title]');
    await expect(summary).toBeFocused();
    await expect(summary.getByRole('heading')).toHaveText('Fix 7 things before publishing');
    await summary.getByRole('link', { name: 'List at least one genre.' }).click();
    await expect(page.getByRole('textbox', { name: 'Genres' })).toBeFocused();
    await expect(page.getByRole('textbox', { name: 'Genres' })).toHaveAttribute('aria-invalid', 'true');
    expect(await axeViolations(page)).toEqual([]);
    await expect(page).toHaveURL(/\/opportunities\/new$/); // no #hash entries
  });

  test('switching type keeps the values typed so far', async ({ page }) => {
    await page.goto('/opportunities/new');
    await waitForScreen(page);
    await page.getByRole('radio', { name: /^Jam session/ }).check();
    await page.getByRole('textbox', { name: 'Genres' }).fill('jazz');
    await page.getByRole('radio', { name: /^Replacement/ }).check();
    await expect(page.getByRole('textbox', { name: 'Genres' })).toHaveCount(0);
    await page.getByRole('radio', { name: /^Jam session/ }).check();
    await expect(page.getByRole('textbox', { name: 'Genres' })).toHaveValue('jazz');
  });

  test('the form has no horizontal scroll at 320px with every field shown', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/opportunities/new');
    await waitForScreen(page);
    await page.getByRole('radio', { name: /^Gig/ }).check();
    await page.getByRole('radio', { name: 'Yes, it’s paid' }).check();
    await publish(page).click();
    expect(await hasHorizontalScroll(page)).toBe(false);
  });
});

test.describe('when saving fails', () => {
  test.use({ baseURL: `http://localhost:${String(FAILING_PORT)}` });

  test('an application rolls back and an error is announced', async ({ page }) => {
    // o7 is by someone else, and Lena hasn't applied.
    await page.goto('/opportunities/o7');
    await waitForScreen(page);
    await page.getByRole('button', { name: 'Apply to sub' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Send application' }).click();
    await expect(page.getByText('Couldn’t save your response. Try again.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Apply to sub' })).toBeVisible();
    await expect(page.getByText('Applied · Pending')).toHaveCount(0);
  });

  test('publishing fails with a message, and the form keeps everything', async ({ page }) => {
    await page.goto('/opportunities/new');
    await waitForScreen(page);
    await page.getByRole('radio', { name: /^Gig/ }).check();
    await TYPES[0].fill(page);
    await publish(page).click();
    await expect(page.getByRole('alert')).toHaveText('Couldn’t publish your opportunity. Check your connection and try again.');
    await expect(page).toHaveURL(/\/opportunities\/new$/);
    await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('Pianist for a hotel brunch');
    await expect(publish(page)).toHaveText('Publish opportunity');
  });
});
