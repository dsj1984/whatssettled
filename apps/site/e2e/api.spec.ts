import { expect, test } from '@playwright/test';

test.skip(({ viewport }) => viewport?.width !== 390, 'Nothing here depends on the size');

test('the API answers beside the files', async ({ request }) => {
  const status = await request.get('/api/v1/status?ref=S900');
  expect(status.status()).toBe(200);
  expect(status.headers()['access-control-allow-origin']).toBe('*');
  expect(await status.json()).toMatchObject({
    match: { problem: 'P900' },
    headline: { rule: 'H1' },
  });

  const schema = await request.get('/api/v1/openapi.json');
  expect(schema.headers()['access-control-allow-origin']).toBe('*');
  expect(await schema.json()).toMatchObject({ openapi: '3.1.0' });
});

test('llms.txt says in plain text what is here', async ({ request }) => {
  const response = await request.get('/llms.txt');
  expect(response.headers()['content-type']).toMatch(/^text\/plain/);
  expect(await response.text()).toContain('https://whatssettled.com/api/v1/fields');
});

test('unknown API and download addresses answer in JSON', async ({ request }) => {
  for (const path of ['/api/v1/nothing', '/downloads/latest/nothing.gz']) {
    const response = await request.get(path);
    expect(response.status()).toBe(404);
    expect(response.headers()['content-type']).toBe('application/problem+json');
  }
});
