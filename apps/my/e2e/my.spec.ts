import { createHash } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

async function sound(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
  const ids = await page.locator('[id]').evaluateAll((all) => all.map(({ id }) => id));
  expect(ids).toEqual([...new Set(ids)]);
  const width = await page.evaluate<[number, number]>('[document.body.scrollWidth, innerWidth]');
  expect(width[0]).toBeLessThanOrEqual(width[1]);
  if (process.env.SHOTS) {
    const name = `${new URL(page.url()).pathname.replaceAll('/', '_')}-${width[1]}.png`;
    await page.screenshot({ path: `${process.env.SHOTS}/${name}`, fullPage: true });
  }
}

test('a stranger sees that it is not open', async ({ page }) => {
  await page.goto('/jobs');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Not open yet');
  await sound(page);
});

test('no address leads to the list of volunteers', async ({ request }) => {
  for (const path of ['/admin/users.json', '/admin', '/users.json']) {
    const response = await request.get(path, { headers: { 'Cf-Access-Jwt-Assertion': 'a.b.c' } });
    expect(response.status(), path).toBe(404);
  }
});

test('a reviewer signs in with a password', async ({ page }) => {
  await page.goto('/auth/review?next=%2Fsettings');
  await sound(page);
  await page.getByLabel('User name').fill('reviewer');
  await page.getByLabel('Password').fill('a-long-password-for-tests');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('You sign in with the test password.')).toBeVisible();
  await sound(page);
});

test('a page has the frame of the main site', async ({ page }) => {
  await page.goto('/');
  const footer = page.getByRole('contentinfo');
  await expect(footer.getByRole('link')).toHaveCount(7);
  await expect(footer.getByRole('link', { name: 'Sources' })).toHaveAttribute(
    'href',
    'https://whatssettled.com/sources',
  );
});

test('from signing in to a history, and out again', async ({ page, context, request, baseURL }, {
  project,
}) => {
  const errors: string[] = [];
  page.on('console', (line) => line.type() === 'error' && errors.push(line.text()));
  // What the schedule does each hour.
  expect((await request.get('/__scheduled?cron=17+*+*+*+*')).ok()).toBe(true);

  await page.goto('/');
  await page.getByRole('link', { name: 'Continue with GitHub' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Put your AI to work');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const copies = page.locator('[data-copy]');
  expect(await copies.count()).toBeGreaterThan(4);
  for (const copy of await copies.all()) {
    // Each is in a closed part of the page or not, and works the same.
    await copy.dispatchEvent('click');
    await expect(copy).toHaveText('Copied');
    const id = await copy.getAttribute('data-copy');
    const copiedText = await page.evaluate<string>('navigator.clipboard.readText()');
    expect(copiedText).toBe(await page.locator(`#${id}`).inputValue());
  }
  await sound(page);
  // The text to paste follows the two choices.
  const start = page.getByLabel('What to tell your AI').filter({ visible: true });
  await expect(start).toHaveValue(/^\/goal .*do that one job/);
  await page.getByRole('radio', { name: 'In parallel' }).first().check();
  await expect(start).toHaveValue(/^\/goal .*number as helper/);
  await page.getByRole('radio', { name: 'Gemini' }).check();
  await expect(start).toHaveValue(/^\/goal .*do that one job/);
  await expect(page.getByText('type @ and choose the app')).toBeVisible();
  await expect(
    page.getByRole('radio', { name: 'In parallel' }).filter({ visible: true }),
  ).toHaveCount(0);
  await page.getByRole('radio', { name: 'Grok' }).check();
  await expect(start).toHaveValue(/^Keep doing jobs/);
  await expect(
    page.getByRole('link', { name: 'Connectors' }).filter({ visible: true }),
  ).toHaveAttribute('href', 'https://grok.com/connectors');
  await page.getByRole('radio', { name: 'Another' }).check();
  await expect(start).toHaveValue(/^Keep doing jobs/);
  await sound(page);

  await page.getByRole('radio', { name: 'Muse' }).check();
  await expect(start).toHaveValue(/^Every day .*10 What/);
  await page.goto('/muse');
  await page.getByRole('button', { name: 'Copy' }).click();
  expect(await page.evaluate<string>('navigator.clipboard.readText()')).toContain(`${baseURL}/mcp`);
  await sound(page);
  await page.goto('/work');

  await page.getByRole('link', { name: 'See all jobs' }).click();
  await expect(page.getByText('3 jobs')).toBeVisible();
  await sound(page);
  await page.getByRole('link', { name: 'Are four colors enough for every map?' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Are four colors enough for every map?',
  );
  await sound(page);

  await page.goto('/work');
  await page.getByRole('banner').getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeHidden();
  await page.goto('/');
  await page.getByRole('link', { name: 'Continue with GitHub' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Put your AI to work');

  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByText('All fields').click();
  await sound(page);
  await page.getByText('Mathematics').click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();

  // An AI app that connects by itself, as Claude or ChatGPT would.
  const mcp = `${baseURL}/mcp`;
  const call = (token: string, method: string, params: object = {}) =>
    request.post('/mcp', {
      headers: { Authorization: `Bearer ${token}` },
      data: { jsonrpc: '2.0', id: 1, method, params },
    });
  expect((await call('none', 'tools/list')).status()).toBe(401);
  const back = `${baseURL}/settings`;
  const registered = await request.post('/oauth/register', {
    data: { client_name: 'Test app', redirect_uris: [back], token_endpoint_auth_method: 'none' },
  });
  const { client_id } = await registered.json();
  const verifier = 'v'.repeat(64);
  const query = new URLSearchParams({
    client_id,
    redirect_uri: back,
    response_type: 'code',
    scope: 'jobs',
    state: 'state',
    resource: mcp,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
  });
  // How Gemini may register: six addresses, here with one of ours, and a secret.
  // It may ask for other scopes, or for none.
  const gemini = await request.post('/oauth/register', {
    data: {
      client_name: 'Google',
      redirect_uris: [
        back,
        ...['', '-sandbox', '-test'].flatMap((kind) =>
          ['r', 'a'].map((path) => `https://oauth-redirect${kind}.googleusercontent.com/${path}/1`),
        ),
      ],
      grant_types: ['authorization_code', 'refresh_token'],
      token_endpoint_auth_method: 'client_secret_post',
    },
  });
  const { client_id: gemini_id, client_secret } = await gemini.json();
  for (const scope of ['', 'offline_access jobs', 'offline_access']) {
    const asked = { client_id: gemini_id, redirect_uri: back, response_type: 'code', scope };
    await page.goto(`/authorize?${new URLSearchParams({ ...asked, state: 'state' })}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Connect Google?');
    await page.getByRole('button', { name: 'Connect' }).click();
    await page.waitForURL(/code=/);
    const token = await request.post('/oauth/token', {
      form: {
        grant_type: 'authorization_code',
        code: new URL(page.url()).searchParams.get('code') as string,
        redirect_uri: back,
        client_id: gemini_id,
        client_secret,
      },
    });
    expect((await call((await token.json()).access_token, 'tools/list')).status()).toBe(200);
  }
  // An app may hand the answer on to another address of its own.
  const handsOn = 'http://localhost:8791/hands-on';
  const far = await request.post('/oauth/register', {
    data: { client_name: 'Muse', redirect_uris: [handsOn], token_endpoint_auth_method: 'none' },
  });
  const asked = { ...Object.fromEntries(query), redirect_uri: handsOn };
  await page.goto(
    `/authorize?${new URLSearchParams({ ...asked, client_id: (await far.json()).client_id })}`,
  );
  // An app that does not take the browser over leaves it on a page that says how it ended.
  await page.route('**/hands-on?*', (route) => route.fulfill({ status: 204 }));
  await page.getByRole('button', { name: 'Connect' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Connected');
  await sound(page);
  await page.unroute('**/hands-on?*');
  await page.getByRole('link', { name: 'Go back to the app' }).click();
  await page.waitForURL(/^http:\/\/127\.0\.0\.1:8791\/\?code=/);
  await page.goto(`/authorize?${query}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Connect Test app?');
  await sound(page);
  // The desktop run is the second person, whose agent has to be of another company.
  await page.getByText(project.name === 'desktop' ? 'Meta (Muse)' : 'xAI (Grok)').click();
  await page.getByRole('button', { name: 'Connect' }).click();
  await page.waitForURL(/settings\?.*code=/);
  const code = new URL(page.url()).searchParams.get('code') as string;
  const answer = await request.post('/oauth/token', {
    form: {
      grant_type: 'authorization_code',
      code,
      client_id,
      redirect_uri: back,
      code_verifier: verifier,
      resource: mcp,
    },
  });
  const { access_token } = await answer.json();
  const text = async (name: string, args: object = {}) =>
    (await (await call(access_token, 'tools/call', { name, arguments: args })).json()).result
      .content[0].text;
  expect(await text('next_jobs', { count: 5 })).toContain('four colors');
  const others = [
    { job: 'claim-P1', model: 'gpt-6', verdict: 'full', reason: 'The same.' },
    { job: 'year-P2', result: 'no_single_year', reason: 'Many steps.' },
  ];
  expect(await text('send_answers', { answers: others })).toContain(
    'Not answered yet: news-P3-2026-12',
  );
  const job = { job: 'news-P3-2026-12', found: false, reason: 'Nothing new.' };
  expect(await text('send_answers', { answers: [job] })).toContain('NOT KEPT');
  const looked_at = ['https://a.example/1', 'https://a.example/2'];
  const kept = await text('send_answers', { answers: [{ ...job, looked_at }] });
  expect(kept).toContain('kept.');
  expect(kept).toContain('next_jobs hands out the next one');
  await page.goto('/work');
  await page.getByRole('link', { name: 'Contributions' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your agents did 3 jobs');
  // Also for the second person: neither of them got jobs right whose answer we know.
  await expect(page.getByText('3waiting')).toBeVisible();
  await sound(page);
  await page.goto('/work');
  await page.getByRole('button', { name: 'Stop all agents' }).click();
  await expect(page.getByText('All agents are stopped')).toBeVisible();
  expect(await text('next_jobs')).toMatch(/^STOP/);
  await page.getByRole('button', { name: 'Allow agents again' }).click();
  await expect(page.getByText('is at work')).toBeVisible();
  expect(await text('next_jobs')).not.toContain('pressed "Stop all agents"');
  await sound(page);
  await page.goto('/settings');
  await expect(page.getByText('used 1 min ago')).toBeVisible();
  await sound(page);
  await page.getByRole('button', { name: 'Remove Test app' }).click();
  await expect(page.getByText('used 1 min ago')).toBeHidden();
  expect((await call(access_token, 'tools/list')).status()).toBe(401);

  await page.getByRole('link', { name: 'Settings' }).click();
  await sound(page);
  // The next window size begins as a new person.
  await page.getByLabel('I am sure').check();
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your account is deleted');
  await page.goto('/you');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Not open yet');
  expect(errors).toEqual([]);
});
