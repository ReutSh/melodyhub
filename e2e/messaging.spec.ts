import type { Page } from '@playwright/test';
import { DEMO_PORT, FAILING_PORT } from '../playwright.config';
import { axeViolations, expect, hasHorizontalScroll, test, waitForScreen } from './fixtures';

// Messaging and calls (specs/stage-1.md §14.4, §14.9 "Messaging" and "Calls"; product §12).
// Runs on the demo build, which has the demo tools; each test starts from fresh demo data.

const DEMO = `http://localhost:${String(DEMO_PORT)}`;

const nav = (page: Page) => page.getByRole('navigation', { name: 'Main' });
const messagesTab = (page: Page) => nav(page).getByRole('link', { name: /^Messages/ });
const messageList = (page: Page) => page.locator('main ol[aria-label^="Messages with"]');
const composer = (page: Page) => page.getByRole('textbox', { name: /^Message / });
const callPanel = (page: Page) => page.locator('dialog[open]').filter({ has: page.getByRole('button', { name: /^(Cancel|End|Accept)$/ }) });

async function openDemoTools(page: Page) {
  await page.getByRole('button', { name: 'Demo', exact: true }).click();
  return page.getByRole('dialog', { name: 'Demo tools' });
}

async function viewAs(page: Page, label: string) {
  const tools = await openDemoTools(page);
  await tools.getByRole('combobox', { name: 'Viewing as' }).selectOption({ label });
  await page.keyboard.press('Escape');
}

async function simulateIncomingCall(page: Page, type: 'Voice' | 'Video', from = 'Sofia Reyes') {
  const tools = await openDemoTools(page);
  await tools.getByRole('combobox', { name: 'From' }).selectOption({ label: from });
  await tools.getByRole('button', { name: type, exact: true }).click();
}

test.describe('the Messaging and Calls scenarios', () => {
  test.use({ baseURL: DEMO });

  test('Messaging: inbox, a scripted reply, a photo, then a video call', async ({ page }) => {
    test.slow();
    await page.goto('/feed');
    await waitForScreen(page);

    // 1. The tab's badge; two unread conversations; one request.
    await expect(messagesTab(page)).toHaveAccessibleName('Messages, 6 unread');
    await messagesTab(page).click();
    await expect(page).toHaveTitle(/^Messages/);
    await expect(page.getByRole('link', { name: 'Sofia Reyes, 2 unread' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Marisol Vega, 3 unread' })).toBeVisible();
    const requests = page.getByRole('region', { name: /Requests/ });
    await expect(requests.getByRole('link', { name: "Sam O'Brien, Message request" })).toBeVisible();

    // 2. Send to Kofi: Sending…, then Sent.
    await page.getByRole('link', { name: 'Kofi Mensah', exact: true }).click();
    await expect(page).toHaveTitle(/^Kofi Mensah · Messages/);
    await composer(page).fill('Are you free for a session Friday?');
    await composer(page).press('Enter');
    const list = messageList(page);
    await expect(list.getByText('Are you free for a session Friday?')).toBeVisible();
    await expect(list.getByText('Sending…')).toBeVisible();
    await expect(list.getByText('Sent', { exact: true })).toBeVisible();

    // 3. Read, typing, then the reply.
    await expect(list.getByText('Read', { exact: true })).toBeVisible();
    await expect(page.getByText('Kofi is typing…')).toBeVisible();
    await expect(list.getByText('For sure, I’m free most evenings this week.')).toBeVisible();
    await expect(page.getByText('Kofi is typing…')).toBeHidden();

    // 4. A sample photo.
    await page.getByRole('button', { name: 'Add photo' }).click();
    await page.getByRole('button', { name: 'Choose sample photo: Stage lights over an empty stage' }).click();
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(list.getByRole('img', { name: 'Stage lights over an empty stage' })).toBeVisible();
    await expect(list.getByText('Sent', { exact: true })).toBeVisible();

    // 5 and Calls 1–3: a video call that connects after 3 seconds, with working controls.
    await page.getByRole('button', { name: 'Video call', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Calling Kofi…' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cancel' })).toBeFocused();
    const connected = page.getByRole('dialog', { name: 'Kofi Mensah' });
    await expect(connected).toBeVisible({ timeout: 6000 });
    await expect(connected.getByRole('timer')).toHaveText(/^0:0\d$/);
    await expect(connected.getByText('Camera preview (demo)')).toBeVisible();
    await connected.getByRole('button', { name: 'Mute' }).click();
    await expect(connected.getByRole('button', { name: 'Unmute' })).toBeVisible();
    await expect(connected.getByRole('status')).toHaveText('Microphone muted');
    await connected.getByRole('button', { name: 'Turn camera off' }).click();
    await expect(connected.getByRole('button', { name: 'Turn camera on' })).toBeVisible();
    await expect(connected.getByText('Camera off')).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
    // The entry records the real length: what the timer showed when End was pressed.
    await expect(connected.getByRole('timer')).not.toHaveText(/^0:0[01]$/);
    const shown = await connected.getByRole('timer').textContent();
    await connected.getByRole('button', { name: 'End' }).click();
    await expect(callPanel(page)).toHaveCount(0);
    const seconds = (text: string) => text.split(':').reduce((total, part) => total * 60 + Number(part), 0);
    // The newest entry (the seed has an older "Video call · 2:14").
    const entry = await list.getByText(/^Video call · \d+:\d\d$/).last().textContent();
    const recorded = seconds((entry ?? '').replace('Video call · ', ''));
    expect(recorded - seconds(shown ?? '')).toBeGreaterThanOrEqual(0);
    expect(recorded - seconds(shown ?? '')).toBeLessThanOrEqual(1);

    // Everything survives a refresh.
    await page.reload();
    await waitForScreen(page);
    await expect(messageList(page).getByText('Are you free for a session Friday?')).toBeVisible();
    await expect(messageList(page).getByRole('img', { name: 'Stage lights over an empty stage' })).toBeVisible();
  });

  test('Calls: an incoming call can be accepted, and then declined', async ({ page }) => {
    await page.goto('/messages/cv-sofia');
    await waitForScreen(page);

    await simulateIncomingCall(page, 'Voice');
    const incoming = page.getByRole('dialog', { name: 'Incoming voice call' });
    await expect(incoming).toBeVisible();
    await expect(incoming.getByText('Sofia Reyes')).toBeVisible();
    await expect(incoming.getByRole('button', { name: 'Accept' })).toBeFocused();
    await incoming.getByRole('button', { name: 'Accept' }).click();
    const connected = page.getByRole('dialog', { name: 'Sofia Reyes' });
    await expect(connected.getByRole('timer')).toBeVisible();
    await expect(connected.getByRole('button', { name: /camera/ })).toHaveCount(0);
    await connected.getByRole('button', { name: 'End' }).click();
    await expect(messageList(page).getByText(/^Voice call · 0:0\d$/)).toBeVisible();

    await simulateIncomingCall(page, 'Voice');
    await page.getByRole('dialog', { name: 'Incoming voice call' }).getByRole('button', { name: 'Decline' }).click();
    await expect(callPanel(page)).toHaveCount(0);
    await expect(messageList(page).getByText('Declined', { exact: true })).toBeVisible();
    // Focus goes back to the page.
    await expect(page.locator('body')).not.toHaveAttribute('inert');
  });

  test('a call survives navigation, and a call from a profile opens the conversation', async ({ page }) => {
    await page.goto('/users/u2');
    await waitForScreen(page);
    await page.getByRole('button', { name: 'Call', exact: true }).click();
    await page.getByRole('button', { name: 'Voice call' }).click();
    await expect(page).toHaveURL(/\/messages\/cv-kofi$/);
    await expect(page.getByRole('dialog', { name: 'Calling Kofi…' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(messageList(page).getByText('Cancelled', { exact: true })).toBeVisible();
  });
});

test('the call panel fits and passes axe at every width', async ({ page }) => {
  await page.goto(`${DEMO}/messages/cv-kofi`);
  await waitForScreen(page);
  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.getByRole('button', { name: 'Voice call', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Calling Kofi…' })).toBeVisible();
    expect(await hasHorizontalScroll(page), `${String(width)}px`).toBe(false);
    expect(await axeViolations(page), `${String(width)}px`).toEqual([]);
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(callPanel(page)).toHaveCount(0);
  }
});

test.describe('unread counts', () => {
  test.use({ baseURL: DEMO });

  test('agree between the tab, the inbox and the conversation', async ({ page }) => {
    await page.goto('/messages');
    await waitForScreen(page);
    await expect(messagesTab(page)).toHaveAccessibleName('Messages, 6 unread');
    await page.getByRole('link', { name: 'Sofia Reyes, 2 unread' }).click();
    await expect(messageList(page).getByText('Also: are you around for a run-through next week?')).toBeVisible();
    // Opening it marks it read: the tab drops by 2.
    await expect(messagesTab(page)).toHaveAccessibleName('Messages, 4 unread');
    await messagesTab(page).click();
    await expect(page.getByRole('link', { name: 'Sofia Reyes', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Marisol Vega, 3 unread' })).toBeVisible();

    // An unanswered incoming call becomes an unread missed call after 30 s.
    await page.clock.install();
    await page.reload();
    await waitForScreen(page);
    await simulateIncomingCall(page, 'Voice', 'Kofi Mensah');
    await expect(page.getByRole('dialog', { name: 'Incoming voice call' })).toBeVisible();
    await page.clock.runFor(31_000);
    await expect(callPanel(page)).toHaveCount(0);
    await expect(messagesTab(page)).toHaveAccessibleName('Messages, 5 unread');
    await expect(page.getByRole('link', { name: 'Kofi Mensah, 1 unread' })).toBeVisible();
  });
});

test.describe('privacy, requests and blocks', () => {
  test.use({ baseURL: DEMO });

  test('people whose settings don’t allow it can’t be messaged or called, with the reason', async ({ page }) => {
    await page.goto('/users/u8');
    await waitForScreen(page);
    const message = page.getByRole('button', { name: 'Message', exact: true });
    await expect(message).toHaveAttribute('aria-disabled', 'true');
    await expect(message).toHaveAccessibleDescription("Message: Maximiliana Konstantinopoulou-Vanderbilt isn't accepting new messages");
    // Still focusable and clickable (aria-disabled), but it does nothing.
    await message.click({ force: true });
    await expect(page).toHaveURL(/\/users\/u8$/);
    await expect(page.getByRole('button', { name: 'Call', exact: true })).toHaveAccessibleDescription(
      "Call: Maximiliana Konstantinopoulou-Vanderbilt isn't accepting calls",
    );

    await page.goto('/users/u4');
    await waitForScreen(page);
    await expect(page.getByRole('button', { name: 'Message', exact: true })).toHaveAccessibleDescription(
      'Message: Dmitri Volkov only accepts messages from connections',
    );
    expect(await axeViolations(page)).toEqual([]);
  });

  test('a request: the sender can send one message; the recipient accepts', async ({ page }) => {
    await page.goto('/messages');
    await waitForScreen(page);
    await viewAs(page, "Sam O'Brien");
    await page.goto('/messages/cv-sam');
    await waitForScreen(page);
    await expect(page.getByRole('note')).toHaveText('You can send more once Lena Park accepts');

    await viewAs(page, 'Lena Park (musician)');
    await expect(page.getByText("Sam O'Brien isn’t a connection. Accept their message?")).toBeVisible();
    await expect(page.getByRole('note')).toHaveText("Accept Sam O'Brien's message to reply");
    expect(await axeViolations(page)).toEqual([]);
    await page.getByRole('button', { name: 'Accept', exact: true }).click();
    await expect(composer(page)).toBeVisible();
    await expect(messagesTab(page)).toHaveAccessibleName('Messages, 5 unread');
  });

  test('a new request to a non-connection: one message, then the composer closes with the reason', async ({ page }) => {
    // Noa (u10) isn't connected to Lena and has no conversation with her.
    await page.goto('/users/u10');
    await waitForScreen(page);
    await page.getByRole('button', { name: 'Message', exact: true }).click();
    await expect(page).toHaveURL(/\/messages\//);
    await composer(page).fill('Hi Noa! Fancy a jam?');
    await composer(page).press('Enter');
    await expect(messageList(page).getByText('Sent', { exact: true })).toBeVisible();
    await expect(page.getByRole('note')).toHaveText('You can send more once Noa accepts');
    await expect(composer(page)).toHaveCount(0);
    await expect(page.getByText('Calls unavailable: You can call once Noa accepts')).toBeVisible();
  });

  test('blocking stops both sides; the blocked person only sees "isn’t accepting"', async ({ page }) => {
    await page.goto('/messages/cv-kofi');
    await waitForScreen(page);
    await page.getByRole('button', { name: 'More options' }).click();
    await page.getByRole('button', { name: 'Block Kofi Mensah' }).click();
    await expect(page.getByText('You blocked Kofi Mensah ·')).toBeVisible();
    await expect(page.getByRole('note')).toHaveText('You blocked Kofi Mensah');
    await expect(page.getByRole('button', { name: /^Voice call/ })).toHaveAttribute('aria-disabled', 'true');

    await viewAs(page, 'Kofi Mensah');
    await expect(page.getByRole('note')).toHaveText("This person isn't accepting messages");
    await page.getByRole('button', { name: /^Video call/ }).click({ force: true });
    await expect(page.getByRole('alert').filter({ hasText: "This person isn't accepting calls" })).toBeVisible();
    await expect(callPanel(page)).toHaveCount(0);

    await viewAs(page, 'Lena Park (musician)');
    await page.goto('/users/u2');
    await waitForScreen(page);
    await expect(page.getByText('You blocked Kofi Mensah ·')).toBeVisible();
    await page.getByRole('button', { name: 'Unblock' }).click();
    await expect(page.getByText('You blocked Kofi Mensah ·')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Message', exact: true })).not.toHaveAttribute('aria-disabled');
  });

  test('a report is confirmed, and offers to block', async ({ page }) => {
    await page.goto('/users/u6');
    await waitForScreen(page);
    await page.getByRole('button', { name: "More options for Sam O'Brien" }).click();
    await page.getByRole('button', { name: "Report Sam O'Brien" }).click();
    const report = page.getByRole('dialog', { name: "Report Sam O'Brien" });
    await report.getByRole('button', { name: 'Send report' }).click();
    await expect(report.getByRole('alert')).toHaveText('Choose a reason.');
    await report.getByRole('radio', { name: 'Spam' }).check();
    expect(await axeViolations(page)).toEqual([]);
    await report.getByRole('button', { name: 'Send report' }).click();
    await expect(report.getByText('Thanks. We’ll review this report.')).toBeVisible();
    await report.getByRole('button', { name: "Block Sam O'Brien" }).click();
    await expect(report.getByText(/is blocked/)).toBeVisible();
    await report.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByText("You blocked Sam O'Brien ·")).toBeVisible();
  });

  test('the privacy page saves who can message and call', async ({ page }) => {
    await page.goto('/users/u1');
    await waitForScreen(page);
    await page.getByRole('link', { name: 'Privacy settings' }).click();
    await expect(page).toHaveTitle(/^Privacy & Sharing/);
    const messageGroup = page.getByRole('group', { name: 'Who can message me' });
    await expect(messageGroup.getByRole('radio', { name: 'Everyone' })).toBeChecked();
    await expect(page.getByRole('group', { name: 'Who can call me' }).getByRole('radio', { name: 'Connections only' })).toBeChecked();
    await messageGroup.getByRole('radio', { name: 'Nobody' }).check();
    await expect(page.getByRole('status')).toHaveText('Saved');
    await page.reload();
    await expect(page.getByRole('group', { name: 'Who can message me' }).getByRole('radio', { name: 'Nobody' })).toBeChecked();

    // Now Dmitri (not someone Lena wrote to first) can't start a conversation with her.
    await viewAs(page, 'Dmitri Volkov');
    await page.goto('/users/u1');
    await waitForScreen(page);
    await expect(page.getByRole('button', { name: 'Message', exact: true })).toHaveAccessibleDescription("Message: Lena Park isn't accepting new messages");
  });

  test('a conversation you’re not in is not found', async ({ page }) => {
    await page.goto('/messages/cv-marisol-dmitri');
    await expect(page.getByRole('heading', { name: 'We couldn’t find that conversation' })).toBeVisible();
  });
});

test.describe('on the failing build', () => {
  test.use({ baseURL: `http://localhost:${String(FAILING_PORT)}` });

  test('a failed send shows "Not sent · Retry", and nothing is saved', async ({ page }) => {
    await page.goto('/messages/cv-kofi');
    await waitForScreen(page);
    await composer(page).fill('Will this arrive?');
    await composer(page).press('Enter');
    const list = messageList(page);
    await expect(list.getByText('Not sent ·')).toBeVisible();
    await list.getByRole('button', { name: 'Retry' }).click();
    await expect(list.getByText('Sending…')).toBeVisible();
    await expect(list.getByText('Not sent ·')).toBeVisible();
    await page.reload();
    await waitForScreen(page);
    await expect(messageList(page).getByText('Will this arrive?')).toHaveCount(0);
  });

  test('a call that can’t start says so on the profile, which stays open', async ({ page }) => {
    await page.goto('/users/u2');
    await waitForScreen(page);
    await page.getByRole('button', { name: 'Call', exact: true }).click();
    await page.getByRole('button', { name: 'Video call' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'The call couldn’t start. Please try again.' })).toBeVisible();
    await expect(page).toHaveURL(/\/users\/u2$/);
    await expect(callPanel(page)).toHaveCount(0);
  });

  test('a failed block and a failed privacy change put things back, with a message', async ({ page }) => {
    await page.goto('/messages/cv-kofi');
    await waitForScreen(page);
    await page.getByRole('button', { name: 'More options' }).click();
    await page.getByRole('button', { name: 'Block Kofi Mensah' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'That didn’t work. Please try again.' })).toBeVisible();
    await expect(composer(page)).toBeVisible();

    await page.goto('/settings/privacy');
    const nobody = page.getByRole('group', { name: 'Who can call me' }).getByRole('radio', { name: 'Nobody' });
    await nobody.check();
    await expect(page.getByRole('alert')).toHaveText('Your change wasn’t saved. Please try again.');
    await expect(nobody).not.toBeChecked();
  });
});
