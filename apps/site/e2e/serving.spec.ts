import { expect, test } from '@playwright/test';

test('pages carry the security headers and hashed files are cached for a year', async ({
  request,
}) => {
  const page = await request.get('/');
  expect(page.headers()['content-security-policy']).toContain("default-src 'self'");
  expect(page.headers()['x-content-type-options']).toBe('nosniff');

  const css = /href="(\/_astro\/[^"]+\.css)"/.exec(await page.text())?.[1];
  const file = await request.get(css ?? '/no-stylesheet-found');
  expect(file.status()).toBe(200);
  expect(file.headers()['cache-control']).toContain('immutable');
});

test('an unknown address is a real 404 with a page', async ({ request }) => {
  for (const path of ['/not-a-page', '/p/P999999', '/a/b/c']) {
    const response = await request.get(path);
    expect(response.status()).toBe(404);
    expect(response.headers()['content-security-policy']).toContain("default-src 'self'");
    expect(await response.text()).toContain('Page not found');
  }
});
