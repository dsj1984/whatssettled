import { expect, it } from 'vitest';
import redirects from './index.ts';

it.each([
  ['http://isitsettled.com/', 'https://whatssettled.com/'],
  ['https://www.whatssettled.com/p/P7?a=1&b=2', 'https://whatssettled.com/p/P7?a=1&b=2'],
  ['https://problemregistry.com//evil.example/x', 'https://whatssettled.com//evil.example/x'],
  ['https://isitsettled.com:8443/x', 'https://whatssettled.com/x'],
])('sends %s to %s', (from, to) => {
  const response = redirects.fetch(new Request(from));
  expect(response.status).toBe(301);
  expect(response.headers.get('Location')).toBe(to);
});
