import { expect } from '@playwright/test';
import { LIST_SCRIPT_BUDGET, PAGE_BUDGET, PAGES, SCRIPT_BUDGET } from './pages.ts';
import { test } from './test.ts';

test.skip(({ viewport }) => viewport?.width !== 390, 'Both sizes load the same files');

for (const [name, path] of Object.entries(PAGES)) {
  // These read the catalog on top, which SPEC 5.8 allows.
  if (['search', 'combined', 'evidenceGroup'].includes(name)) continue;
  test(`${name} stays inside the page and script budgets`, async ({ page }) => {
    const client = await page.context().newCDPSession(page);
    await client.send('Network.enable');
    const types = new Map<string, string>();
    const sizes = new Map<string, number>();
    client.on('Network.responseReceived', ({ requestId, type }) => types.set(requestId, type));
    client.on('Network.loadingFinished', ({ requestId, encodedDataLength }) =>
      sizes.set(requestId, encodedDataLength),
    );
    await page.goto(path, { waitUntil: 'networkidle' });

    const sum = (type?: string) =>
      [...sizes].reduce((n, [id, size]) => (!type || types.get(id) === type ? n + size : n), 0);
    test.info().annotations.push({ type: 'bytes', description: `${sum('Script')} of ${sum()}` });
    const isList = (await page.locator('#explore').count()) > 0;
    expect(sum('Script')).toBeLessThan(isList ? LIST_SCRIPT_BUDGET : SCRIPT_BUDGET);
    expect(sum()).toBeLessThan(PAGE_BUDGET);
  });
}
