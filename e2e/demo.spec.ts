import type { Page } from '@playwright/test';
import { DEMO_PORT } from '../playwright.config';
import { axeViolations, expect, test, waitForScreen } from './fixtures';

// The demo foundation (specs/stage-1.md §14.2, branch 1's criteria in §14.11).

const DEMO = `http://localhost:${String(DEMO_PORT)}`;

const demoButton = (page: Page) => page.getByRole('button', { name: 'Demo', exact: true });
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Demo tools' });
const likeButton = (page: Page) => page.locator('main article').getByRole('button', { name: /^Like/ });

async function openDemoTools(page: Page) {
  await demoButton(page).click();
  await expect(dialog(page)).toBeVisible();
}

test('a normal production build has no demo tools', async ({ page }) => {
  await page.goto('/feed');
  await waitForScreen(page);
  await expect(demoButton(page)).toHaveCount(0);
  await expect(page.getByText('Demo tools')).toHaveCount(0);
});

test.describe('with the demo tools', () => {
  test('switching user changes "me" everywhere, without a reload', async ({ page }) => {
    await page.goto(`${DEMO}/users/u11`);
    await waitForScreen(page);
    await expect(page.locator('main').getByText('You', { exact: true })).toHaveCount(0);
    // Marks the page, to prove it isn't reloaded.
    await page.evaluate(() => {
      (window as unknown as { notReloaded: boolean }).notReloaded = true;
    });

    await openDemoTools(page);
    const switcher = dialog(page).getByRole('combobox', { name: 'Viewing as' });
    await expect(switcher).toHaveValue('u1');
    await switcher.selectOption({ label: 'Marisol Vega (organizer)' });
    // Read out from inside the dialog: the page behind a modal dialog is inert.
    await expect(dialog(page).getByRole('status')).toHaveText('Now viewing as Marisol Vega');
    // The dialog stays open while the screens re-mount behind it.
    await expect(dialog(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toBeHidden();

    // The same URL, now your own profile; and the Profile tab points to it.
    await expect(page).toHaveURL(/\/users\/u11$/);
    await expect(page.locator('main').getByText('You', { exact: true })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/users/u11');
    expect(await page.evaluate(() => (window as unknown as { notReloaded?: boolean }).notReloaded)).toBe(true);

    // Saved: still Marisol after a refresh.
    await page.reload();
    await waitForScreen(page);
    await expect(page.locator('main').getByText('You', { exact: true })).toBeVisible();
  });

  test('a like and an opportunity response survive a refresh, and Reset restores the seed', async ({ page }) => {
    // p6 has no like from Lena; o11 (the showcase) has no response from her.
    await page.goto(`${DEMO}/posts/p6`);
    await waitForScreen(page);
    await expect(likeButton(page)).toHaveAttribute('aria-pressed', 'false');
    await likeButton(page).click();
    await expect(likeButton(page)).toHaveAttribute('aria-pressed', 'true');

    await page.goto(`${DEMO}/opportunities/o11`);
    await waitForScreen(page);
    await page.getByRole('button', { name: 'RSVP' }).click();
    // Saved once the button is usable again (it's aria-disabled while saving).
    await expect(page.getByRole('button', { name: 'Not going' })).not.toHaveAttribute('aria-disabled', 'true');

    await page.reload();
    await waitForScreen(page);
    await expect(page.getByRole('button', { name: 'Not going' })).toBeVisible();
    await page.goto(`${DEMO}/posts/p6`);
    await waitForScreen(page);
    await expect(likeButton(page)).toHaveAttribute('aria-pressed', 'true');

    // Reset asks first; Cancel changes nothing.
    await openDemoTools(page);
    await dialog(page).getByRole('button', { name: 'Reset demo data…' }).click();
    await dialog(page).getByRole('button', { name: 'Cancel' }).click();
    await dialog(page).getByRole('button', { name: 'Reset demo data…' }).click();
    await dialog(page).getByRole('button', { name: 'Reset demo data', exact: true }).click();
    await expect(dialog(page).getByRole('status')).toHaveText('Demo data reset');
    await expect(dialog(page).getByRole('button', { name: 'Reset demo data…' })).toBeFocused();
    await page.keyboard.press('Escape');

    await expect(likeButton(page)).toHaveAttribute('aria-pressed', 'false');
    await page.reload();
    await waitForScreen(page);
    await expect(likeButton(page)).toHaveAttribute('aria-pressed', 'false');
    await page.goto(`${DEMO}/opportunities/o11`);
    await waitForScreen(page);
    await expect(page.getByRole('button', { name: 'RSVP' })).toBeVisible();
  });

  test('Reset goes back to Lena', async ({ page }) => {
    await page.goto(`${DEMO}/feed`);
    await waitForScreen(page);
    await openDemoTools(page);
    const switcher = dialog(page).getByRole('combobox', { name: 'Viewing as' });
    await switcher.selectOption('u11');
    await dialog(page).getByRole('button', { name: 'Reset demo data…' }).click();
    await dialog(page).getByRole('button', { name: 'Reset demo data', exact: true }).click();
    await expect(switcher).toHaveValue('u1');
  });

  test('the dialog is accessible: focus moves in, Escape closes and returns focus', async ({ page }) => {
    await page.goto(`${DEMO}/feed`);
    await waitForScreen(page);
    await openDemoTools(page);
    await expect(dialog(page)).toContainText('Data generated on');
    await expect(dialog(page)).toContainText('Simulate incoming call');
    // showModal() moves focus into the dialog and makes the page behind it inert.
    expect(await page.evaluate(() => document.activeElement?.closest('dialog') !== null)).toBe(true);
    expect(await axeViolations(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toBeHidden();
    await expect(demoButton(page)).toBeFocused();
  });

  test('on phones the Demo button sits in the top bar, clear of the tab bar and the message composer', async ({ page }) => {
    await page.goto(`${DEMO}/messages/cv-kofi`);
    await waitForScreen(page);
    const button = await demoButton(page).boundingBox();
    const header = await page.locator('body > div header, #root header').first().boundingBox();
    const photo = await page.getByRole('button', { name: 'Add photo' }).boundingBox();
    if (!button || !header || !photo) throw new Error('missing elements');
    expect(button.y + button.height).toBeLessThanOrEqual(header.y + header.height);
    expect(button.y + button.height).toBeLessThan(photo.y);
  });
});
