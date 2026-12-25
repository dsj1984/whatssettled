import { expect } from '@playwright/test';
import { PAGES } from './pages.ts';
import { test } from './test.ts';

test.skip(({ viewport }) => viewport?.width !== 390, 'The budget is for a phone');

/** SPEC 5.8. */
const MOST_LCP_MS = 1_500;
/** Google calls 0.1 good. Fonts that swap or lists that load late go over this first. */
const MOST_SHIFT = 0.05;

const TIMED = [
  'home',
  'problem',
  'accepted',
  'browse',
  'combined',
  'search',
  'disagreements',
] as const;

for (const name of TIMED) {
  test(`${name} shows quickly on a slow phone, and nothing jumps`, async ({ page }) => {
    const client = await page.context().newCDPSession(page);
    await client.send('Network.enable');
    await client.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 70,
      downloadThroughput: (9 * 1_000_000) / 8,
      uploadThroughput: (3 * 1_000_000) / 8,
    });
    await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.addInitScript(() => {
      const seen = { lcp: 0, shift: 0 };
      Object.assign(window, { seen });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) seen.lcp = entry.startTime;
      }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries())
          seen.shift += (entry as unknown as { value: number }).value;
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(PAGES[name], { waitUntil: 'networkidle' });
    const { lcp, shift } = await page.evaluate(
      () => (window as unknown as { seen: { lcp: number; shift: number } }).seen,
    );
    test.info().annotations.push({ type: 'speed', description: `${Math.round(lcp)} ms, ${shift}` });
    expect(lcp).toBeGreaterThan(0);
    expect(lcp).toBeLessThan(MOST_LCP_MS);
    expect(shift).toBeLessThan(MOST_SHIFT);
  });
}
