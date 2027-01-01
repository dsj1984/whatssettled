import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { PAGES } from './pages.ts';
import { test } from './test.ts';

// The target is WCAG 2.2 AA. These two rules are part of it, and off in axe by default.
const RULES = {
  'target-size': { enabled: true },
  'label-content-name-mismatch': { enabled: true },
};

// WCAG 1.4.12: a reader may set at least this much space.
const SPACING =
  '* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important } p { margin-bottom: 2em !important }';

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const path of Object.values(PAGES)) {
  test(`${path} has no accessibility problems and stays inside the screen`, async ({
    page,
    viewport,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.text().includes('Content Security Policy')) errors.push(message.text());
    });
    await page.goto(path);
    // Closed sections hide their contents from the checks. An open menu would hide the page on
    // a phone, and has a check of its own.
    await page.evaluate(() => {
      for (const section of document.querySelectorAll('details')) {
        section.open = section.id !== 'menu';
      }
    });
    if (path.startsWith('/search'))
      await expect(page.locator('#explore-rows li')).not.toHaveCount(0);

    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      const { violations } = await new AxeBuilder({ page }).options({ rules: RULES }).analyze();
      expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.html)])).toEqual([]);
    }
    expect(await overflow(page)).toBe(0);
    expect(errors).toEqual([]);

    // On a phone a table is laid out as blocks, and some browsers then stop calling it a
    // table. Only roles in the markup keep it one, so every part needs its own.
    const unnamed = page.locator(
      'table.stack:not([role]), table.stack :is(thead, tbody, tr, th, td):not([role])',
    );
    await expect(unnamed).toHaveCount(0);

    if (viewport?.width !== 390) return;
    // WCAG 1.4.10: 320 pixels is also a 1280 pixel screen at 400% zoom.
    await page.setViewportSize({ width: 320, height: 640 });
    expect(await overflow(page), 'at 320 pixels').toBe(0);
    await page.evaluate((css) => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      document.adoptedStyleSheets = [sheet];
    }, SPACING);
    expect(await overflow(page), 'with more space between letters and lines').toBe(0);
  });
}

test('the open menu has no accessibility problems', async ({ page }) => {
  await page.goto('/about');
  await page.locator('#menu summary').click();
  const areas = page.locator('.fold-area');
  if (await areas.first().isVisible()) for (const area of await areas.all()) await area.click();
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    const { violations } = await new AxeBuilder({ page })
      .options({ rules: RULES })
      .include('header')
      .analyze();
    expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.html)])).toEqual([]);
  }
});
