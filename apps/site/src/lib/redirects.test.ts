import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('keeps every redirect within what Cloudflare applies', () => {
  const file = readFileSync(new URL('../../public/_redirects', import.meta.url), 'utf8');
  const from = file
    .split('\n')
    .flatMap((line) => (line.startsWith('/') ? [line.split(' ')[0]] : []));
  expect(new Set(from).size).toBe(from.length);
  const firstDynamic = from.findIndex((path) => path?.includes('*'));
  // It drops what comes after the 100th rule from here on, without an error.
  expect(from.length - firstDynamic).toBeLessThanOrEqual(100);
  expect(from.slice(firstDynamic).every((path) => path?.includes('*'))).toBe(true);
});
