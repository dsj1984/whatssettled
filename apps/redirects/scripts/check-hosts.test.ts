import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import redirects from '../src/index.ts';
import { redirectFailure, redirectingAddresses } from './check-hosts.ts';

const config = await readFile(new URL('../wrangler.jsonc', import.meta.url), 'utf8');

it('asks every other address over HTTP and HTTPS, and the canonical one over HTTP', () => {
  expect(redirectingAddresses(config)).toEqual([
    'http://whatssettled.com',
    'http://www.whatssettled.com',
    'https://www.whatssettled.com',
    'http://isitsettled.com',
    'https://isitsettled.com',
    'http://www.isitsettled.com',
    'https://www.isitsettled.com',
    'http://problemregistry.com',
    'https://problemregistry.com',
    'http://www.problemregistry.com',
    'https://www.problemregistry.com',
    'http://whatissettled.com',
    'https://whatissettled.com',
    'http://www.whatissettled.com',
    'https://www.whatissettled.com',
  ]);
});

it('accepts what the redirect Worker answers', async () => {
  const worker: typeof fetch = async (input) => redirects.fetch(new Request(input));
  for (const address of redirectingAddresses(config)) {
    expect(await redirectFailure(address, worker)).toBeNull();
  }
});

it.each([
  ['a page', () => new Response('hello')],
  ['a temporary redirect', () => Response.redirect('https://whatssettled.com/p/P7?view=expert')],
  ['a lost query', () => Response.redirect('https://whatssettled.com/p/P7', 301)],
  [
    'a first step that only adds HTTPS',
    () => Response.redirect('https://isitsettled.com/p/P7?view=expert', 301),
  ],
])('reports %s', async (_, answer) => {
  const failure = await redirectFailure('http://isitsettled.com', async () => answer());
  expect(failure).toContain('http://isitsettled.com: ');
});

it('accepts a first step to HTTPS on www.whatssettled.com, and only there', async () => {
  const upgrade: typeof fetch = async (input) =>
    Response.redirect(String(input).replace('http:', 'https:'), 301);
  expect(await redirectFailure('http://www.whatssettled.com', upgrade)).toBeNull();
  expect(await redirectFailure('https://www.whatssettled.com', upgrade)).not.toBeNull();
  expect(await redirectFailure('http://www.isitsettled.com', upgrade)).not.toBeNull();
});

it('reports an address that does not answer', async () => {
  const failure = await redirectFailure('https://isitsettled.com', async () => {
    throw new TypeError('fetch failed', { cause: new Error('getaddrinfo ENOTFOUND') });
  });
  expect(failure).toContain('ENOTFOUND');
});
