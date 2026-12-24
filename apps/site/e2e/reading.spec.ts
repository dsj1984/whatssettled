import { expect, test } from '@playwright/test';
import { PAGES } from './pages.ts';

test('a reader finds a problem, opens the detail and reaches the source', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('searchbox').fill('BSD');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/search\?q=BSD$/);
  await page.getByRole('link', { name: 'Birch and Swinnerton-Dyer conjecture' }).click();
  await expect(page).toHaveURL(PAGES.problem);

  const claims = page.locator('summary', { hasText: 'Claims and checks' }).first();
  await claims.focus();
  await page.keyboard.press('Enter');
  const table = claims.locator('xpath=..');
  await expect(table).toHaveAttribute('open', '');
  await expect(table.locator('a[href^="https://"]').first()).toBeVisible();
});

// SPEC 6.6: what the problem is, what is claimed, who checked it and what is open.
test('the answer is on the first screen', async ({ page, viewport }) => {
  await page.goto(PAGES.problem);
  const height = viewport?.height ?? 0;
  for (const part of ['h1', '.ask', '.two']) {
    const box = await page.locator(part).first().boundingBox();
    expect(box && box.y + box.height).toBeLessThanOrEqual(height);
  }
});

// Without its own font the sign vanishes on many phones, and √2 reads as 2.
test('a root sign has a font to be drawn with', async ({ page }) => {
  await page.goto(PAGES.problem, { waitUntil: 'networkidle' });
  await expect(page.locator('msqrt').first()).toBeVisible();
  const status = await page.evaluate(
    () => [...document.fonts].find((f) => f.family.includes('STIX Two Math Radical'))?.status,
  );
  expect(status).toBe('loaded');
});

test('a problem with many parts keeps its first screen short', async ({ page }) => {
  await page.goto(PAGES.manyParts);
  await page.getByRole('link', { name: '2 more parts are listed below' }).click();
  await expect(page.locator('#parts')).toBeInViewport();
});

test('one link opens every section', async ({ page }) => {
  await page.goto(PAGES.problem);
  const total = await page.locator('details').count();
  await page.getByRole('link', { name: 'Open all detail' }).click();
  await expect(page.locator('details[open]')).toHaveCount(total);
});

test('a merged problem explains itself and unrelated visitors do not see it', async ({ page }) => {
  await page.goto('/p/P904');
  await expect(page.locator('#from-P904')).toBeVisible();
  await page.goto(new URL(page.url()).pathname);
  await expect(page.locator('#from-P904')).toBeHidden();
});

test('the first Tab reaches a link that skips to the content', async ({ page }) => {
  await page.goto(PAGES.problem);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
});

test('a search with no match says that this proves nothing', async ({ page }) => {
  await page.goto('/search?q=zzzzqqqq');
  await expect(page.getByRole('status').filter({ hasText: 'No problem matches' })).toContainText(
    'does not mean it is open',
  );
});

test('a reader can report an error with or without a GitHub account', async ({ page }) => {
  await page.goto(PAGES.sources);
  const report = page.getByRole('link', { name: 'Report an error' });
  await expect(report).toHaveAttribute('href', /error-report\.yml.*%2Fsources$/);
  await page.goto(PAGES.about);
  await expect(page.locator('main a[href^="mailto:"]')).toBeVisible();
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });

  test('the page reads in full and every section can open', async ({ page }) => {
    await page.goto(PAGES.problem);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.getByRole('link', { name: 'Open all detail' }).click();
    await expect(page.locator('details table').first()).toBeVisible();
  });

  test('search offers another way in', async ({ page }) => {
    await page.goto('/search');
    await expect(
      page
        .locator('main')
        .getByRole('link', { name: /browse/i })
        .first(),
    ).toBeVisible();
  });
});
