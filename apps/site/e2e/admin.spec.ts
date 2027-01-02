import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import type {
  JobSettings,
  JobsOverview,
  Volunteer,
  VolunteerWork,
} from '@whatssettled/core/volunteers';
import { CLIENT } from '../scripts/dist.ts';
import type { HealthDay } from '../src/admin/files.ts';
import { test } from './test.ts';

test('nobody gets to /admin without Cloudflare Access, however they write it', async ({
  request,
}) => {
  const files = ['/admin/health.json', '/admin/health-2.gz', '/admin/today.json'];
  const others = [
    '/admin',
    '/admin/',
    '/admin.html',
    '/admin/index.html',
    '/admin/history.json',
    '/admin/users.json',
    '/admin/jobs.json',
  ];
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

const USER: Volunteer = {
  id: 'a-1',
  accounts: ['github:11'],
  name: null,
  joined_at: Date.UTC(2026, 11, 28),
  paused: false,
  trusted: true,
  agents: ['<b>Codex</b>', '<b>Codex</b>'],
  results: 0,
  work: [
    {
      kind: 'year',
      company: 'openai',
      outcome: 'confirmed',
      test: null,
      n: 4,
      last_at: Date.UTC(2026, 11, 29),
    },
  ],
};
const USERS: Volunteer[] = [
  USER,
  { ...USER, id: 'a-2', accounts: ['google:22'], trusted: false, agents: [], work: [] },
];
const WORK: VolunteerWork[] = [
  {
    problem: 'P1',
    title: 'Is <i>this</i> true?',
    kind: 'year',
    is_review: false,
    company: 'openai',
    model: 'GPT-6',
    outcome: 'confirmed',
    test: null,
    sent_at: Date.UTC(2026, 11, 29),
  },
];

const waits = { first: 0, ai: 0, person: 0 };
const none = { left: 0, waits, out: 0, done: 0, disputed: 0 };
const JOBS: JobsOverview = {
  synced_at: Date.UTC(2026, 11, 30),
  kinds: [
    {
      kind: 'claim',
      left: 1500,
      waits: { first: 1488, ai: 10, person: 2 },
      out: 3,
      done: 40,
      disputed: 1,
    },
    { ...none, kind: 'year', left: 2800, waits: { ...waits, first: 2800 } },
  ],
  ais: [
    {
      company: 'openai',
      now: [{ kind: 'claim', is_check: false, n: 3 }],
      answers: 12,
      last_at: Date.UTC(2026, 11, 30),
      ready: { first: 4288, checks: 0 },
    },
    { company: 'meta', now: [], answers: 0, last_at: null, ready: { first: 4288, checks: 0 } },
  ],
  settings: {
    off: [],
    order: {},
    withheld: { meta: { answers: [], checks: ['explain', 'source', 'passage'] } },
  },
  days: [
    { date: '2026-12-29', kind: 'claim', answers: 80, done: 40 },
    { date: '2026-12-29', kind: 'year', answers: 5, done: 0 },
  ],
  left: { '2026-12-30': { claim: 1500, year: 2800 } },
  counts: [{ at: Date.UTC(2027, 0, 1), open: { claim: 1500, year: 2900 }, done: { claim: 20 } }],
};

/** Shows the files of the build as the Worker does to whom Access let in. */
async function signIn(page: Page, history: HealthDay[]) {
  const { headers } = await fetch('http://localhost:8788/about');
  const policy = headers.get('content-security-policy') ?? '';
  await page.route(/\/admin(\/|\?|$)/, async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/admin/history.json') return route.fulfill({ json: history });
    if (pathname === '/admin/jobs.json') return route.fulfill({ json: JOBS });
    if (pathname === '/admin/users.json') return route.fulfill({ json: USERS });
    if (pathname === '/admin/users/a-1.json') return route.fulfill({ json: WORK });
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

  await tab('Users').click();
  const rows = page.locator('#users-rows tr');
  await expect(rows.first()).toContainText('GitHub 11');
  await expect(rows.first().locator('small')).toHaveText('<b>Codex</b>');
  await page.getByRole('button', { name: 'Reverse' }).click();
  await expect(rows.first()).toContainText('Google 22');
  await page.locator('#users-tools [name=job]').selectOption('year');
  await expect(rows).toHaveCount(1);
  await expect(page).toHaveURL(/turned=yes&job=year#users$/);
  await page.locator('#users-list').getByRole('button', { name: 'Clear' }).click();
  await expect(rows).toHaveCount(2);
  await page.getByRole('button', { name: 'GitHub 11' }).click();
  await expect(page.locator('#user-rows')).toContainText('Is <i>this</i> true?');
  await expect(page).toHaveURL(/of=a-1#users$/);
  await page.getByRole('button', { name: 'All users' }).click();
  await expect(rows).toHaveCount(2);

  await tab('Jobs').click();
  await expect(page.locator('#jobs-summary')).toHaveText(
    '4,300 jobs are left. 12 of them have an answer and wait for a check.',
  );
  await expect(page.locator('#jobs-all tr')).toHaveText(/^All4,288102/);
  const sent: JobSettings[] = [];
  let works = true;
  await page.route('**/admin/job-settings.json', (route) => {
    const body = route.request().postDataJSON() as JobSettings;
    sent.push(body);
    return works ? route.fulfill({ json: body }) : route.fulfill({ status: 404 });
  });
  const proofs = page.getByRole('switch', { name: 'Hand out proofs' });
  await proofs.uncheck();
  await expect(page.locator('#jobs-saved')).toHaveText('Saved.');
  await expect(proofs).not.toBeChecked();
  await expect(proofs).toBeFocused();
  await page.getByLabel('Order of years').selectOption('First');
  await expect.poll(() => sent.at(-1)).toMatchObject({ off: ['claim'], order: { year: 'first' } });
  works = false;
  await proofs.click();
  await expect(page.locator('#jobs-saved')).toContainText('not saved');
  await expect(proofs).not.toBeChecked();
  errors.length = 0;
  works = true;

  await page.getByRole('button', { name: 'AIs', exact: true }).click();
  await expect(page.locator('#jobs-kinds')).toBeHidden();
  const ais = page.locator('#jobs-ais');
  await expect(ais).toContainText('Answering 3 proofs');
  await expect(ais).toContainText('No checks');
  await page.getByRole('button', { name: 'Change what Muse gets' }).click();
  await page.getByRole('group', { name: 'Checks' }).getByLabel('Sources').check();
  await expect(ais).toContainText('No checks of explanations and reviews');
  await page.getByRole('button', { name: 'By day' }).click();
  await expect(page.locator('#jobs-days tr').nth(1)).toContainText('85');
  await expect(page.locator('#jobs-open-n')).toHaveText('4,300');
  await expect(page.locator('#jobs-all-n')).toHaveText('4,340');
  await page.locator('#jobs-stacked').hover({ position: { x: 1, y: 50 } });
  await expect(page.locator('#jobs-open-n')).toHaveText('5,386');
  await page.locator('#jobs-kind').selectOption('year');
  await expect(page.locator('#jobs-open-n')).toHaveText('2,800');
  await expect(page.locator('#jobs-days tr').nth(1)).not.toContainText('85');
  await expect(page).toHaveURL(/jobs=days&kind=year#jobs$/);

  for (const name of ['Health', 'Added', 'Pages', 'Fields', 'Users', 'Jobs']) {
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
