import { expect, hasHorizontalScroll, test, waitForScreen } from './fixtures';

// specs/stage-1-improvements.md §3 and §4.

test('a completely empty profile shows the header and both empty states, and nothing empty', async ({ page }) => {
  await page.goto('/users/u10');
  await waitForScreen(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Noa');
  const header = page.locator('main header').first();
  await expect(header.getByRole('img', { name: 'Noa’s profile photo' })).toHaveText('N');
  await expect(header.locator('p:empty, ul:empty, dl:empty, dd:empty')).toHaveCount(0);
  await expect(header.locator('dl')).toHaveCount(0);
  await expect(page.getByText('No media yet')).toBeVisible();
  await expect(page.getByText('No posts yet')).toBeVisible();
});

test('a profile without photo or cover shows initials and a gradient cover', async ({ page }) => {
  await page.goto('/users/u8');
  await waitForScreen(page);
  const avatar = page.getByRole('img', { name: 'Maximiliana Konstantinopoulou-Vanderbilt’s profile photo' });
  await expect(avatar).toHaveText('MK');
  const header = page.locator('main header').first();
  await expect(header.locator('img')).toHaveCount(0);
  const cover = header.locator(':scope > div').first();
  expect(await cover.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain('gradient');
  // Genres are empty, so only the Instruments group shows.
  await expect(header.locator('dt')).toHaveText(['Instruments']);
});

test('a long name wraps in the profile heading and truncates in one-line places, with the full name kept', async ({ page }) => {
  const name = 'The Extraordinarily Long-Winded Midnight Brass & Strings Collective';
  await page.goto('/users/u9');
  await waitForScreen(page);
  const heading = page.getByRole('heading', { level: 1 });
  await expect(heading).toHaveText(name);
  expect((await heading.boundingBox())?.height ?? 0).toBeGreaterThan(60); // wrapped onto several lines

  await page.goto('/posts/p18');
  await waitForScreen(page);
  const nameLink = page.locator('main article header').getByRole('link', { name });
  await expect(nameLink).toHaveAttribute('title', name);
  const truncated = await nameLink.evaluate((el) => el.scrollWidth > el.clientWidth && getComputedStyle(el).textOverflow === 'ellipsis');
  expect(truncated).toBe(true);

  // The other one-line place: a comment's author name (the Collective comments first on p17, so it's in the feed preview).
  await page.goto('/feed');
  await waitForScreen(page);
  const card = page.getByRole('article', { name: 'Maximiliana Konstantinopoulou-Vanderbilt' });
  const commentName = card.locator('ul li').first().getByRole('link', { name });
  await expect(commentName).toHaveAttribute('title', name);
  expect(await commentName.evaluate((el) => el.scrollWidth > el.clientWidth && getComputedStyle(el).textOverflow === 'ellipsis')).toBe(true);
});

test('a long track title ends with an ellipsis and keeps the full title on hover', async ({ page }) => {
  await page.goto('/posts/p18');
  await waitForScreen(page);
  const title = page.getByText(/^Nocturne for Twelve Horns/);
  await expect(title).toHaveAttribute('title', /Unmixed\)$/);
  expect(await title.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
});

test('a post with 30+ comments: the feed previews 2, the post page lists all of them', async ({ page }) => {
  await page.goto('/feed');
  await waitForScreen(page);
  const card = page.getByRole('article', { name: 'Maximiliana Konstantinopoulou-Vanderbilt' });
  await expect(card.locator('ul li')).toHaveCount(2);
  await card.getByRole('link', { name: 'View all 32 comments' }).click();
  await expect(page).toHaveURL(/\/posts\/p17$/);
  await waitForScreen(page);
  await expect(page.locator('main article section li')).toHaveCount(32);
});

test('the 800+ character post keeps its paragraphs, and long URLs and titles never overflow', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/posts/p17');
  await waitForScreen(page);
  const text = page.locator('main article > p').first();
  expect((await text.innerText()).length).toBeGreaterThan(800);
  expect(await text.evaluate((el) => getComputedStyle(el).whiteSpace)).toBe('pre-line');
  await page.goto('/posts/p18');
  await waitForScreen(page);
  expect(await hasHorizontalScroll(page)).toBe(false);
  const overflowing = await page.locator('main article *').evaluateAll((els) =>
    els.filter((el) => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1).map((el) => el.tagName),
  );
  expect(overflowing).toEqual([]);
});

test('a photo that fails to load falls back to initials', async ({ page }) => {
  await page.route('https://i.pravatar.cc/**', (route) => route.fulfill({ status: 404, body: '' }));
  await page.goto('/users/u1');
  await waitForScreen(page);
  await expect(page.getByRole('img', { name: 'Lena Park’s profile photo' })).toHaveText('LP');
});

for (const width of [320, 375]) {
  test(`at ${width.toString()}px, long profile names never split a word across lines or overflow`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const userId of ['u8', 'u9']) {
      await page.goto(`/users/${userId}`);
      await waitForScreen(page);
      const heading = page.getByRole('heading', { level: 1 });
      // Each word (split at spaces and hyphens, where a break is fine) must sit on one line.
      const split = await heading.evaluate((h1) => {
        const text = h1.firstChild;
        if (!(text instanceof Text)) return ['no text node'];
        const broken: string[] = [];
        for (const match of text.data.matchAll(/[^\s-]+/g)) {
          const range = document.createRange();
          range.setStart(text, match.index);
          range.setEnd(text, match.index + match[0].length);
          if (range.getClientRects().length > 1) broken.push(match[0]);
        }
        return broken;
      });
      expect(split, `${userId}: words split across lines`).toEqual([]);
      expect(await heading.evaluate((h1) => h1.scrollWidth <= h1.clientWidth)).toBe(true);
      expect(await hasHorizontalScroll(page)).toBe(false);
    }
  });
}
