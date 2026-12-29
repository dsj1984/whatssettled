import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { CLIENT } from '../scripts/dist.ts';
import type { HealthDay } from '../src/admin/files.ts';
import { test } from './test.ts';

test('nobody gets to /admin without Cloudflare Access, however they write it', async ({
  request,
}) => {
  const files = ['/admin/health.json', '/admin/health-2.gz', '/admin/today.json'];
  const others = ['/admin', '/admin/', '/admin.html', '/admin/index.html', '/admin/history.json'];
  const written = [
    '/%61dmin',
    '/%61dmin/health.json',
    '/admin%2Fhealth.json',
    '//admin/health.json',
  ];
  const more = [
    '/x/../admin/health.json',
    '/admin/./health.json',
    '/admin/health%2Ejson',
    '/admin%2ehtml',
  ];
  for (const path of [...files, ...others, ...written, ...more]) {
    const response = await request.get(`http://localhost:8788${path}`, {
      headers: { 'Cf-Access-Jwt-Assertion': 'not.a.token' },
    });
    expect(response.status(), path).toBe(404);
  }
});

/** Shows the files of the build as the Worker does to whom Access let in. */
async function signIn(page: Page, history: HealthDay[]) {
  const { headers } = await fetch('http://localhost:8788/about');
  const policy = headers.get('content-security-policy') ?? '';
  await page.route(/\/admin(\/|\?|$)/, async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/admin/history.json') return route.fulfill({ json: history });
    const file = pathname === '/admin' ? 'admin.html' : pathname.slice(1);
    return route.fulfill({
      body: await readFile(`${CLIENT}/${file}`),
      contentType: file.endsWith('html') ? 'text/html; charset=utf-8' : 'application/octet-stream',
      headers: { 'Content-Security-Policy': policy },
    });
  });
}

test('/admin lists what pages lack, and filters them', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  const today = JSON.parse(await readFile(`${CLIENT}/admin/today.json`, 'utf8')) as HealthDay;
  await signIn(page, [{ ...today, date: '2026-12-22' }, today]);
  await page.goto('/admin?type=finding');
  const tab = (name: string) =>
    page.getByRole('navigation', { name: 'Parts of this page' }).getByRole('link', { name });
  await expect(tab('Health')).toHaveAttribute('aria-current', 'page');
  const logo = page.getByRole('banner').getByRole('link', { name: 'What’s Settled' });
  await expect(logo).toHaveAttribute('href', '/');
  const total = today.tallies.finding.pages;
  await expect(page.locator('#health-count')).toHaveText(new RegExp(`^${total} pages?$`));
  await expect(page.locator('#health-types tr')).toHaveCount(3);
  await expect(page.locator('#health-days tr')).toHaveCount(2);

  await tab('Added').click();
  await expect(page.locator('#health-types')).toBeHidden();
  const all = Object.values(today.tallies).reduce((n, { pages }) => n + pages, 0);
  await expect(page.locator('#added-total')).toHaveText(String(all));
  await page.getByLabel('Field').first().selectOption({ label: 'Physics' });
  await expect(page.locator('#added-total')).not.toHaveText(String(all));
  await expect(page).toHaveURL(/added=physics#added$/);
  await page.locator('#added-field').selectOption('');

  await tab('Pages').click();
  await page.getByRole('searchbox').fill('taken back');
  await expect(page.locator('#health-rows tr')).toHaveCount(1);
  await expect(page).toHaveURL(/type=finding&q=|q=taken\+back/);
  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(page).toHaveURL(/\/admin#pages$/);
  await page.getByLabel('Missing part').selectOption('explained');
  await expect(page.locator('#health-rows tr').first()).toContainText('Plain explanation');

  for (const name of ['Health', 'Added', 'Pages', 'Fields']) {
    await tab(name).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.html)])).toEqual([]);
    }
    const { scrollWidth, clientWidth } = await page.evaluate(() => document.documentElement);
    expect(scrollWidth, name).toBe(clientWidth);
  }
  expect(errors).toEqual([]);
});

test('/admin says so when the sign-in has run out', async ({ page }) => {
  await signIn(page, []);
  await page.route('**/admin/health.json', (route) => route.fulfill({ status: 404 }));
  await page.goto('/admin');
  await expect(page.locator('#admin-status')).toContainText('could not be loaded');
});
