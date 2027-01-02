import AxeBuilder from '@axe-core/playwright';
import { expect } from '@playwright/test';
import { DONATE_URL } from '../src/lib/links.ts';
import { PAGES } from './pages.ts';
import { AT_WORK, test } from './test.ts';

test('a reader finds a problem, opens the detail and reaches the source', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Search problems' }).fill('BSD');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/search\?q=BSD$/);
  await page.getByRole('link', { name: 'Birch and Swinnerton-Dyer conjecture' }).click();
  await expect(page).toHaveURL(PAGES.problem);

  const part = page.locator('.part > summary').first();
  await part.focus();
  await page.keyboard.press('Enter');
  const claims = page.locator('summary', { hasText: 'Claims and checks' }).first();
  await claims.focus();
  await page.keyboard.press('Enter');
  const table = claims.locator('xpath=..');
  await expect(table).toHaveAttribute('open', '');
  await expect(table.locator('a[href^="https://"]').first()).toBeVisible();
});

test('the search box offers problems and the keyboard can open one', async ({ page }) => {
  await page.goto('/about');
  // A single character must not be a shortcut (WCAG 2.1.4).
  await page.keyboard.press('/');
  await expect(page.getByRole('combobox')).not.toBeFocused();
  await page.keyboard.press('Control+k');
  await page.keyboard.type('birch and swin');
  await expect(page.getByRole('option').first()).toContainText('Birch and Swinnerton-Dyer');
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('combobox')).toHaveAttribute('aria-activedescendant', 'suggestion-0');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(PAGES.problem);
});

test('the empty search box offers a few lists, and a search without a match the closest', async ({
  page,
}) => {
  await page.goto('/');
  const box = page.getByRole('combobox', { name: 'Search problems' });
  await expect(page.getByRole('listbox')).toBeHidden();
  await box.click();
  await expect(page.getByRole('option').first()).toHaveText('Recently settled');
  await box.fill('swinnerton dyer zebra');
  await expect(page.getByRole('option').last()).toHaveText('No exact match. See the closest ones');
  await box.fill('');
  await page.getByRole('option', { name: 'Has a prize' }).click();
  await expect(page).toHaveURL('/browse/with/a-prize');
});

test('the note about late updates is not in the page until it is true', async ({ page }) => {
  await page.clock.setFixedTime('2026-12-24T00:00:00Z');
  await page.goto('/about');
  await expect(page.locator('#late')).toBeEmpty();
  await page.clock.setFixedTime('2027-01-24T00:00:00Z');
  await page.goto('/about');
  await expect(page.locator('#late')).toContainText('Some records may be behind');
});

test('filters combine, share an address, and come off again', async ({ page }) => {
  await page.goto('/browse/field/mathematics/number-theory');
  const status = page.getByRole('status').first();
  const before = await status.textContent();
  const filters = page.locator('#filters');
  await filters.getByText('Status', { exact: true }).first().click();
  await filters.getByRole('link', { name: 'Disputed or mixed' }).click();
  await expect(page).toHaveURL('/browse?field=mathematics/number-theory&group=disputed');
  await expect(status).not.toHaveText(before ?? '');
  // It says "Loading…" in between.
  await expect(status).toHaveText(/^[\d,]+ problems?$/);
  const both = (await status.textContent()) ?? '';

  await page.reload();
  await expect(status).toHaveText(both);
  await page.getByRole('link', { name: 'Remove filter: Number theory' }).click();
  await expect(page).toHaveURL('/browse/group/disputed');
  await page.goBack();
  await expect(status).toHaveText(both);
});

test('the menu leads to every field, and the page takes the color of its area', async ({
  page,
}) => {
  await page.goto(PAGES.about);
  const menu = page.locator('#menu');
  await menu.locator('summary').click();
  await expect(menu.getByText('Mind and Society').filter({ visible: true })).toBeVisible();
  const psychology = menu.getByRole('link', { name: /^Psychology/ });
  // On a phone the fields of an area are folded.
  const area = menu.getByRole('button', { name: 'Mind and Society' });
  if (await area.isVisible()) {
    await expect(psychology).toBeHidden();
    await area.click();
  }
  await page.keyboard.press('Escape');
  await expect(menu).not.toHaveAttribute('open');
  await page.keyboard.press('Enter');
  await psychology.click();
  await expect(page).toHaveURL(PAGES.findings);
  await expect(page.locator('body')).toHaveAttribute('data-area', 'society');
  await page.getByRole('link', { name: 'All fields' }).click();
  await expect(page).toHaveURL('/browse');
  await expect(page.locator('body')).not.toHaveAttribute('data-area');
});

test('the number of fields opens the menu that lists them', async ({ page }) => {
  await page.goto(PAGES.home);
  const number = page.locator('.figures').getByRole('link', { name: /fields/ });
  const menu = page.locator('#menu');
  await number.click();
  await expect(menu).toHaveAttribute('open');
  await expect(menu.locator('.mega-areas > [data-area] :focus')).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(menu).not.toHaveAttribute('open');
  await expect(number).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(menu).toHaveAttribute('open');
  await expect(page).toHaveURL(PAGES.home);
});

test('About is in sight as soon as the menu opens', async ({ page }) => {
  await page.goto(PAGES.home);
  const about = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'About' });
  if (!(await about.isVisible())) await page.locator('#menu summary').click();
  await expect(about).toBeInViewport({ ratio: 1 });
  await about.click();
  await expect(page).toHaveURL(PAGES.about);
});

test('typing on a list searches inside it', async ({ page }) => {
  await page.goto('/browse/field/mathematics/number-theory');
  await page.getByRole('searchbox').fill('riemann');
  await expect(page).toHaveURL('/search?q=riemann&field=mathematics/number-theory');
  await expect(page.locator('#explore-rows h3').first()).toContainText('Riemann');
  await page.getByRole('searchbox').fill('');
  await expect(page).toHaveURL('/browse/field/mathematics/number-theory');
});

// SPEC 6.6: what the problem is, what is claimed, who checked it and what is open.
test('the answer is on the first screen', async ({ page, viewport }) => {
  await page.goto(PAGES.problem);
  const height = viewport?.height ?? 0;
  for (const part of ['h1', '.ask', '.answer']) {
    const box = await page.locator(part).first().boundingBox();
    expect(box && box.y + box.height).toBeLessThanOrEqual(height);
  }
});

test.describe(() => {
  test.use({ hasPortal: false });
  test('pointing at a link fetches its page ahead of the click', async ({ page, viewport }) => {
    test.skip(viewport?.width !== 1280, 'A phone has no pointer to rest on a link');
    await page.goto('/browse');
    const ahead = page.waitForRequest((request) => request.headers()['sec-purpose'] === 'prefetch');
    await page.locator('#explore-rows a').first().hover();
    expect(new URL((await ahead).url()).pathname).toMatch(/^\/p\//);
  });
});

// Without its own font the sign vanishes on many phones, and √2 reads as 2.
test('a root sign has a font to be drawn with', async ({ page }) => {
  await page.goto(PAGES.problem, { waitUntil: 'networkidle' });
  await expect(page.locator('msqrt').first()).toBeVisible();
  const status = await page.evaluate(
    () => [...document.fonts].find((f) => f.family.includes('Formulas'))?.status,
  );
  expect(status).toBe('loaded');
});

test('a problem with many parts keeps its first screen short', async ({ page }) => {
  await page.goto(PAGES.manyParts);
  await page.getByRole('link', { name: '2 more parts are listed below' }).click();
  await expect(page.locator('#parts')).toBeInViewport();
});

test('the header stays in view and covers neither a linked section nor its own menus', async ({
  page,
}) => {
  await page.goto(`${PAGES.problem}#explained`);
  const header = await page.locator('.top .brand').boundingBox();
  const title = await page.locator('#explained h2').first().boundingBox();
  expect(header?.y).toBeGreaterThanOrEqual(0);
  expect(title?.y).toBeGreaterThanOrEqual((header?.y ?? 0) + (header?.height ?? 0));

  // A click fails when something lies over its target.
  await page.goto('/');
  await page.getByRole('searchbox').or(page.getByRole('combobox')).first().fill('example');
  await page.locator('#suggestions a, #suggestions [role="option"]').last().click();
  await expect(page).not.toHaveURL('/');
});

test('the parts of the header never touch', async ({ page }) => {
  await page.goto('/about');
  for (const width of [320, 390, 768, 900, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const box = async (part: string) =>
      (await page.locator(part).boundingBox()) ?? { x: 0, width: 0 };
    // On a phone the portal is an icon, and the menu comes last.
    const order =
      width < 760
        ? ['.top .brand', '.top form', '.top .person', '.top nav']
        : ['.top .brand', '.top nav', '.top form', '.top .end'];
    let end = 0;
    for (const part of order) {
      const { x, width: size } = await box(part);
      expect(size, `${part} at ${width} px`).toBeGreaterThan(0);
      expect(x, `${part} at ${width} px`).toBeGreaterThanOrEqual(end);
      end = x + size;
    }
    expect(end, `${width} px`).toBeLessThanOrEqual(width);
  }
});

test('the footer rests at the bottom of a window taller than the page', async ({ page }) => {
  await page.setViewportSize({ width: 1711, height: 2000 });
  for (const path of ['/', '/not-a-page']) {
    await page.goto(path);
    const [below, scroll] = await page.evaluate(() => [
      window.innerHeight - (document.querySelector('footer')?.getBoundingClientRect().bottom ?? 0),
      document.documentElement.scrollHeight - window.innerHeight,
    ]);
    expect(Math.abs(below ?? 99), path).toBeLessThan(1);
    expect(scroll, path).toBe(0);
  }
});

test('one link opens every section', async ({ page }) => {
  await page.goto(PAGES.problem);
  const total = await page.locator('main details').count();
  await page.getByRole('link', { name: 'Open all detail' }).click();
  await expect(page.locator('main details[open]')).toHaveCount(total);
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

test('a question with no match gets the closest ones, marked as such', async ({ page }) => {
  await page.goto('/search?q=why+does+the+riemann+hypothesis+zzzz');
  await expect(page.getByRole('heading', { name: 'Closest matches' })).toBeVisible();
  await expect(page.locator('#explore-rows h3').first()).toContainText('Riemann');
  await page.getByRole('link', { name: /^riemann/ }).click();
  await expect(page).toHaveURL('/search?q=riemann');
  await expect(page.getByRole('heading', { name: 'Closest matches' })).toBeHidden();
});

test('a slow search does not show the last results as its own', async ({ page }) => {
  await page.goto('/search?q=riemann');
  await expect(page.locator('#explore-rows h3').first()).toBeVisible();
  await page.route('**/words/**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.getByRole('searchbox').fill('jacobian');
  await expect(page.getByRole('status').filter({ hasText: 'Searching' })).toBeVisible();
  await expect(page.locator('#explore-rows')).toBeHidden();
  await expect(page.locator('#explore-rows h3').first()).toContainText('Jacobian');
});

test('links to How it works lead to the same part of About', async ({ page }) => {
  const parts =
    'statuses marks how-much-is-settled percentages headlines findings medicine lists topics diseases results security periods good-for-ai matching papers explanations identifiers errors';
  await page.goto(PAGES.about);
  for (const id of parts.split(' ')) await expect(page.locator(`#${id}`)).toHaveCount(1);
  await page.goto('/how-it-works#periods');
  await expect(page).toHaveURL('/about#periods');
  await expect(page.locator('#periods p')).toBeInViewport();
  await page.goto('/how-it-works/corrections');
  await expect(page).toHaveURL(PAGES.corrections);
});

test('giving opens Stripe in a new page, after saying that it cannot be refunded', async ({
  page,
}) => {
  await page.goto(PAGES.donate);
  const give = page.getByRole('link', { name: 'Donate with Stripe' });
  await expect(give).toHaveAttribute('href', DONATE_URL);
  await expect(give).toHaveAttribute('target', '_blank');
  await expect(give).toHaveAccessibleDescription(/non-refundable/);
  await expect(give).toBeInViewport({ ratio: 1 });
});

test('only links to other sites open in a new tab, and they say so', async ({ page }) => {
  const [asFile, byWorker] = [PAGES.problem, PAGES.listed];
  for (const path of [asFile, byWorker, PAGES.about, PAGES.sources, PAGES.changes]) {
    await page.goto(path);
    const wrong = await page.locator('a[href]').evaluateAll((links) =>
      links.flatMap((link) => {
        if (!(link instanceof HTMLAnchorElement) || link.protocol === 'mailto:') return [];
        const leaves =
          link.origin !== location.origin && link.origin !== 'https://my.whatssettled.com';
        return leaves === (link.target === '_blank') ? [] : link.outerHTML;
      }),
    );
    expect(wrong).toEqual([]);
    const source = page.locator('a[target="_blank"]').first();
    await expect(source).toHaveAccessibleDescription('Opens in a new tab');
  }
});

test('a reader can report an error with or without a GitHub account', async ({ page }) => {
  await page.goto(PAGES.sources);
  const report = page.getByRole('link', { name: 'Report an error' });
  await expect(report).toHaveAttribute('href', /error-report\.yml.*%2Fsources$/);
  const contact = page.getByRole('link', { name: 'Contact' });
  await expect(contact).toHaveAttribute('href', /^mailto:/);
  await page.goto(PAGES.about);
  await expect(page.locator('main a[href^="mailto:"]')).toBeVisible();
  await page.goto(PAGES.problem);
  await expect(page.locator('main a[href*="?subject="]')).toBeVisible();
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });

  test('the page reads in full and every section can open', async ({ page }) => {
    await page.goto(PAGES.problem);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.getByRole('link', { name: 'Open all detail' }).click();
    await expect(page.locator('details details table').first()).toBeVisible();
  });

  test('each filter is a page of its own', async ({ page }) => {
    await page.goto('/browse');
    const filters = page.locator('#filters');
    await filters.getByText('More', { exact: true }).first().click();
    await filters.getByRole('link', { name: 'Has a prize' }).click();
    await expect(page).toHaveURL('/browse/with/a-prize');
    await expect(page.locator('#explore-rows li')).not.toHaveCount(0);
  });

  test('a part of a ring and a group of evidence show their own problems', async ({ page }) => {
    await page.goto('/browse/field/physics');
    const open = page.locator('#explore-settled .one').getByRole('link', { name: /not settled/ });
    const counted = /, (\d+) problem/.exec((await open.textContent()) ?? '')?.[1];
    await open.click();
    await expect(page).toHaveURL(/\?field=physics&ring=open$/);
    await expect(page).toHaveTitle('Physics: Not settled | What’s Settled');
    await expect(page.locator('#explore-title')).toHaveText('Physics: Not settled');
    await expect(page.locator('#explore-count')).toHaveText(`${counted} problems`);
    await expect(page.locator('#explore-rows > li')).toHaveCount(Math.min(50, Number(counted)));

    await page.goto('/evidence');
    const group = page.locator('main a[href^="/browse?evidence="]').first();
    await group.click();
    const shown = await page.locator('#explore-rows > li').count();
    expect(shown).toBeGreaterThan(0);
    await expect(page.locator('#explore-count')).toHaveText(
      `${shown} ${shown === 1 ? 'problem' : 'problems'}`,
    );
  });

  test('a filter that needs scripts never shows all problems as its answer', async ({ page }) => {
    await page.goto('/browse?field=physics&status=open');
    await expect(page.locator('#explore-title')).toHaveText('Problems');
    await expect(page.locator('#explore-rows > li')).toHaveCount(0);
    await expect(page.locator('#explore-count')).toBeEmpty();
    // One filter alone has a page of its own, and a query without a filter means all.
    await page.goto('/browse?group=disputed');
    await expect(page).toHaveURL('/browse/group/disputed');
    await page.goto('/browse?utm_source=x');
    await expect(page.locator('#explore-title')).toHaveText('All problems');
    await expect(page.locator('#explore-rows > li')).toHaveCount(50);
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

test('a finding lists the repeat that did not find it', async ({ page }) => {
  await page.goto(PAGES.finding);
  await expect(page.getByRole('row', { name: /Did not find it/ })).toBeVisible();
});

test('a page about medicine says first that it is not medical advice', async ({ page }) => {
  await page.goto(PAGES.medical);
  const caution = page.getByText('This is not medical advice');
  await expect(caution).toBeVisible();
  const title = page.getByRole('heading', { level: 1 });
  const top = async (each: typeof title) => (await each.boundingBox())?.y ?? Number.NaN;
  expect(await top(caution)).toBeLessThan(await top(title));
  await expect(page.getByText('Does this treatment work?')).toHaveCount(0);
});

test('the sources page says what is wrong, and notices when the runs have stopped', async ({
  page,
}) => {
  // The time of the sample data, so that only the source with a held run is in trouble.
  await page.clock.setFixedTime(new Date('2026-12-23T21:00:00Z'));
  await page.goto(PAGES.sources);
  const summary = page.locator('#summary');
  const row = page.getByRole('row', { name: /Example Registry/ });
  await expect(summary).toHaveText(/^(\d+) of (?!\1 )\d+ sources are up to date$/);
  await expect(row).toContainText('New data on hold');
  await expect(row.locator('.light')).toHaveAttribute('data-light', 'yellow');

  await page.clock.setFixedTime(new Date('2028-01-01T00:00:00Z'));
  await page.reload();
  await expect(summary).toHaveText(/^0 of \d+ sources are up to date$/);
  await expect(row).toContainText('Behind schedule');
  await expect(row.locator('.light')).toHaveAttribute('data-light', 'red');
});

test('a reader searches, filters and sorts the sources, and can share the result', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-12-23T21:00:00Z'));
  await page.goto(PAGES.sources);
  const rows = page.locator('#source-rows tr:visible');
  const all = await rows.count();
  const words = page.getByRole('searchbox', { name: 'Search sources' });

  await words.fill('Erdős');
  await expect(rows.first()).toContainText('erdos-db');
  expect(await rows.count()).toBeLessThan(all);
  await words.fill('no such source');
  await expect(rows).toHaveCount(0);
  await expect(page.getByText('No source matches.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(rows).toHaveCount(all);
  await expect(page).toHaveURL(PAGES.sources);

  await page.getByRole('button', { name: /^Delayed/ }).click();
  await expect(rows).toHaveCount(1);
  await expect(page).toHaveURL(/\?health=yellow$/);
  await page.reload();
  await expect(rows).toHaveCount(1);
  await expect(page.locator('#source-count')).toHaveText(`1 of ${all} sources`);

  await page.goto(`${PAGES.sources}?field=mathematics&sort=health`);
  await expect(page.getByRole('combobox', { name: 'Field' })).toHaveValue('mathematics');
  await expect(rows.first()).toContainText('New data on hold');
});

test('each source shows its license and credit on request', async ({ page }) => {
  await page.goto(PAGES.sources);
  const row = page.getByRole('row', { name: /Example Registry/ });
  const terms = row.locator('.license > div');
  await expect(terms).toBeHidden();
  await row.getByText('License', { exact: false }).first().click();
  await expect(terms).toBeVisible();
  await expect(terms).toContainText(/License|license/);
});

test('the filter menus work by keyboard, and More takes several choices', async ({ page }) => {
  await page.goto('/browse');
  const status = page.locator('#facet-status summary');
  await status.press('Enter');
  const open = page.locator('#facet-status').getByRole('link', { name: 'Open' });
  await expect(open).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(open).toBeHidden();
  await expect(status).toBeFocused();

  await page.locator('#facet-with summary').press('Enter');
  const more = page.locator('#facet-with');
  await more.getByRole('link', { name: 'Has a prize' }).press('Enter');
  await expect(page).toHaveURL('/browse/with/a-prize');
  await expect(more.getByRole('link', { name: /Has a prize.*on, follow/ })).toBeFocused();
  await more.getByRole('link', { name: 'Sources disagree' }).press('Enter');
  await expect(more.locator('summary')).toHaveText('More 2 chosen');
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Remove filter: Sources disagree, Has a prize' }).click();
  await expect(page).toHaveURL('/browse');
});

test('every mark says what it means, by mouse, touch and keyboard', async ({ page }, {
  project,
}) => {
  await page.goto(PAGES.status);
  const tip = page.getByRole('tooltip');
  const mark = page.locator('#explore-rows .tip').first();
  if (project.use.hasTouch) await mark.tap();
  else await mark.hover();
  await expect(tip).toContainText('Claimed, and disputed');
  await expect(tip).toContainText('Someone has raised a problem that is not resolved.');
  await page.keyboard.press('Escape');
  await expect(tip).toBeHidden();
  await page.locator('#explore-rows h3 a').first().focus();
  await page.keyboard.press('Tab');
  await expect(mark).toHaveAccessibleDescription(/Someone has raised a problem/);

  for (const path of Object.values(PAGES)) {
    await page.goto(path);
    const silent = await page.locator('main .mk').evaluateAll((marks) =>
      marks
        .filter((m) => !m.closest('.key'))
        .filter((m) => {
          const drawing = m.querySelector('use')?.getAttribute('href') ?? '#none';
          return !m.closest('[data-tip]') && !document.querySelector(`${drawing}[data-tip]`);
        })
        .map((m) => m.parentElement?.outerHTML.slice(0, 200)),
    );
    expect(silent, path).toEqual([]);
  }
});

test('the rings of a field leave when another filter joins, and come back', async ({ page }) => {
  await page.goto('/browse/field/physics');
  const rings = page.locator('#explore-settled .share');
  await expect(rings.first()).toBeVisible();
  await page.locator('#facet-status summary').click();
  await page.locator('#facet-status a', { hasText: 'Open' }).first().click();
  await expect(rings).toHaveCount(0);
  await page.goBack();
  await expect(rings.first()).toBeVisible();
});

test('a ring, its parts and its key open the problems they count', async ({ page }) => {
  await page.goto('/browse/field/physics');
  const panel = page.locator('#explore-settled .one');
  const ring = await panel.locator('.share .done').boundingBox();
  if (!ring) throw new Error('The ring has no settled part');
  await page.mouse.click(ring.x + ring.width * 0.92, ring.y + ring.height / 2);
  await expect(page).toHaveURL(/ring=earlier$/);
  await expect(page.locator('#explore-title')).toHaveText(/: Previously settled$/);
  await page.goBack();
  const open = panel.getByRole('link', { name: /not settled/ });
  const counted = /, (\d+) problem/.exec((await open.textContent()) ?? '')?.[1];
  await open.press('Enter');
  await expect(page).toHaveURL(/ring=open$/);
  await expect(page.locator('#explore-count')).toHaveText(`${counted} problems`);

  await page.goto('/');
  const card = page.locator('.ring-card').first();
  const total = /settled, (\d+) problems/.exec((await card.textContent()) ?? '')?.[1];
  // The link of the card lies above its title.
  await card.locator('h3').click({ force: true });
  await expect(page).toHaveURL(/ring=all\.math$/);
  await expect(page.locator('#explore-count')).toHaveText(`${total} problems`);
  await page.goBack();
  await card.locator('.fields a').first().click();
  await expect(page).toHaveURL(/browse\/field\/mathematics$/);
});

test('a page says when its sources were checked and when it last changed', async ({ page }) => {
  await page.goto(PAGES.problem);
  const dates = page.locator('.dates');
  await expect(dates).toContainText(/Sources read \w{3} \d+, \d{4}/);
  await expect(dates).toContainText(/Changed \w{3} \d+, \d{4}/);
  await dates.getByRole('link').click();
  await expect(page.locator('#checked')).toContainText('Formal Conjectures: ');

  // The date for the whole site is on Sources alone.
  await page.goto(PAGES.field);
  await expect(page.locator('.dates')).toHaveCount(0);
  await page.goto('/sources');
  await expect(page.getByRole('main')).toContainText('Our last run was');
});

test('a reader copies the BibTeX entry of a problem', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(PAGES.problem);
  await page.getByText('BibTeX and a badge for your site').click();
  await page.getByRole('button', { name: 'Copy BibTeX' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(
    /^@misc\{whatssettled-P/,
  );
});

test('the old addresses of disagreements lead to the filter', async ({ page }) => {
  await page.goto('/disagreements/reason/listed-twice');
  await expect(page).toHaveURL('/browse/with/a-disagreement');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sources disagree');
});

test('the chart on Progress shows every year and every field, and leads to the lists', async ({
  page,
}) => {
  await page.goto(PAGES.progress);
  const section = page.locator('#over-time');
  const share = section.locator('.overtime-share');
  await expect(share).toContainText(/of \d+ problems settled\s*$/);
  const today = (await share.locator('strong').textContent()) ?? '';
  const year = section.getByRole('slider', { name: 'Year' });
  await year.press('Home');
  await expect(share).toContainText('problems settled by 2000');
  await expect(section).toContainText(`${today} today`);
  await year.press('End');
  await expect(share.locator('strong')).toHaveText(today);

  // A domain shows its fields, a field its chart, and the way back stays open.
  const menu = section.locator('#facet-field');
  const heading = section.getByRole('heading', { level: 2 });
  await menu.locator('summary').click();
  await menu.getByRole('button', { name: /^Mind and Society/ }).click();
  await menu.getByRole('link', { name: /^Psychology/ }).click();
  await expect(page).toHaveURL(/#field-psychology$/);
  await expect(heading).toHaveText('Psychology');
  await expect(menu.locator('.panel')).toBeHidden();
  await menu.getByRole('link', { name: 'Remove filter: Field' }).click();
  await expect(heading).toHaveText('All problems');
  await page.goBack();
  await expect(heading).toHaveText('Psychology');

  await section.getByText('Since 2000').first().click();
  await section.getByRole('button', { name: 'Since 2020' }).click();
  await year.press('Home');
  await expect(share).toContainText('problems in Psychology settled by 2020');

  await section.getByRole('link', { name: /\d problems$/ }).click();
  await expect(page).toHaveURL(/browse\/field\/psychology$/);
});

test('every dot of the job queue says its question, out to the last ring', async ({
  browser,
  viewport,
}) => {
  const isPhone = viewport?.width === 390;
  const context = await browser.newContext({ hasTouch: isPhone, isMobile: isPhone });
  const page = await context.newPage();
  // Jobs that somebody really has now would stand on some of the dots.
  await page.route('https://my.whatssettled.com/now.json', (route) => route.abort());
  const rings = [{ math: 50 }, { math: 100, life: 100 }, { math: 300 }, { math: 200, life: 1 }];
  const math = Array.from({ length: 200 }, (_, i) => ['claim', 'P7', `Question ${i}?`, null]);
  await page.route('**/data/queue.json', (route) => route.fulfill({ json: { rings, fields: {} } }));
  await page.route('**/data/queue-4.json', (route) => route.fulfill({ json: { math } }));
  await page.goto('/progress#queue');
  const queue = page.locator('#queue');
  const says = queue.locator('.queue-job');
  const drawing = queue.locator('svg');
  await expect(queue.locator('.ring')).toHaveCount(4);
  const { width = 0, height = 0 } = (await drawing.boundingBox()) ?? {};
  const edge = { position: { x: width / 2, y: height * 0.98 } };
  const last = queue.getByRole('button', { name: /^4 ?Last/ });

  // A ring and an area go together.
  const life = queue.getByRole('button', { name: 'Life and Health' });
  await life.click();
  await expect(says).toHaveText('101 jobs in Life and Health');
  await last.click();
  await expect(says).toHaveText('1 job in ring 4, Life and Health');
  await last.click();
  await life.click();

  const words = /^Check a proof for Question \d+\?/;
  if (isPhone) {
    await drawing.tap(edge);
    await expect(says).toHaveText(words);
    await says.getByRole('link', { name: 'Open the question' }).click();
  } else {
    await drawing.hover(edge);
    await expect(queue.locator('.queue-tip')).toHaveText(words);
    await expect(queue.locator('.ring.dim')).toHaveCount(3);
    await drawing.click(edge);
  }
  await expect(page).toHaveURL(/\/p\/P7/);
  await context.close();
});

test('the job queue has a dot for each job, and marks those that agents have', async ({
  page,
  viewport,
}) => {
  await page.goto('/progress#queue');
  const queue = page.locator('#queue');
  await expect(queue.getByRole('heading')).toHaveText(/^\d+ jobs in line$/);
  await expect(queue.locator('.queue-now .n')).toHaveText('2');
  const jobs = queue.locator('svg').getByRole('link');
  await expect(jobs).toHaveCount(2);
  const job = jobs.and(page.getByLabel(/counting remainders/));
  await job.hover({ force: true });
  await expect(queue.locator('.queue-tip')).toContainText('Explaining Can counting remainders');
  const next = queue.getByRole('button', { name: /^2 ?Next/ });
  await next.click();
  await expect(next).toHaveAttribute('aria-pressed', 'true');
  await expect(queue.locator('.ring.dim')).toHaveCount(3);
  await next.click();
  await expect(queue.locator('.ring.dim')).toHaveCount(0);
  if (viewport?.width === 390) return;
  await job.click({ force: true });
  await expect(page).toHaveURL(/\/p\/P7/);
});

test('the job queue marks nothing when the portal is down', async ({ page }) => {
  await page.route('https://my.whatssettled.com/now.json', (route) => route.abort());
  await page.goto('/progress#queue');
  const queue = page.locator('#queue');
  await expect(queue.getByRole('heading')).toHaveText(/^\d+ jobs in line$/);
  await expect(queue.locator('.queue-now')).toBeHidden();
  await expect(queue.locator('.job')).toHaveCount(0);
});

test.describe('agents at work on the home page', () => {
  const NOW_JSON = 'https://my.whatssettled.com/now.json';

  test('are counted, circle the rings of their areas, and can be paused', async ({ page }) => {
    await page.goto('/');
    const line = page.locator('#at-work');
    await expect(line).toContainText('3 agents at work');
    await expect(line.getByRole('link', { name: '3 agents at work' })).toHaveAttribute(
      'href',
      '/progress#queue',
    );
    await expect(line.locator('.doing a')).toHaveAttribute('href', '/p/P7');
    await expect(page.locator('[data-area="math"] .agent')).toHaveCount(1);
    await expect(page.locator('[data-area="society"] .agent')).toHaveCount(2);
    await expect(page.locator('.areas .orbit')).toHaveCount(2);
    const pause = line.getByRole('button', { name: 'Pause the movement' });
    await pause.click();
    await expect(pause).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.orbit').first()).toHaveCSS('animation-play-state', 'paused');
  });

  test('stay inside their box with a long title that has no page', async ({ page }) => {
    const question = 'A very long title of a roadmap that compares many technologies '.repeat(4);
    const jobs = [{ ...AT_WORK.jobs[0], kind: 'source', problem: null, question }];
    await page.route(NOW_JSON, (route) =>
      route.fulfill({
        json: { ...AT_WORK, jobs },
        headers: { 'Access-Control-Allow-Origin': '*' },
      }),
    );
    await page.goto('/');
    for (const size of ['100%', '200%']) {
      await page.evaluate((value) => {
        document.documentElement.style.fontSize = value;
      }, size);
      const text = page.locator('#at-work .doing');
      await expect(text).toContainText('Looking for a list of questions:');
      const spills = await text.evaluate((p) => {
        const box = p.closest('.at-work');
        const pause = box?.querySelector('button')?.getBoundingClientRect();
        const count = box?.querySelector('.agents a')?.getBoundingClientRect();
        const title = p.querySelector('.job-title')?.getBoundingClientRect();
        const edge = box?.getBoundingClientRect();
        if (!edge || !title || !count || !pause) return true;
        const line = Number.parseFloat(getComputedStyle(p).lineHeight);
        return (
          title.bottom > edge.bottom ||
          title.right > edge.right ||
          count.right > pause.left ||
          p.getBoundingClientRect().height > line * 1.5
        );
      });
      expect(spills, size).toBe(false);
    }
  });

  test('stand still for readers who asked for less motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('.orbit').first()).toHaveCSS('animation-name', 'none');
    await expect(page.locator('#at-work button')).toBeHidden();
  });

  test('take no room when nobody works or the portal is down', async ({ page }) => {
    const idle = { ...AT_WORK, agents: 0, fields: {}, jobs: [] };
    await page.route(NOW_JSON, (route) =>
      route.fulfill({ json: idle, headers: { 'Access-Control-Allow-Origin': '*' } }),
    );
    await page.goto('/');
    const line = page.locator('#at-work');
    await expect(line).toHaveCSS('height', '0px');
    await expect(line).toBeHidden();
    await expect(page.locator('.orbit')).toHaveCount(0);
    await page.route(NOW_JSON, (route) => route.abort());
    await page.reload();
    await expect(page.locator('.figures')).toBeVisible();
    await expect(line).toHaveCSS('height', '0px');
  });
});
