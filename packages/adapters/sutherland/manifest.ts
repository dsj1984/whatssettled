import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'sutherland',
  name: 'Lean re-checks by Andrew Sutherland',
  homeUrl: 'https://math.mit.edu/~drew/',
  role: 'checker',
  kind: 'file',
  state: 'live',
  cadence: 'daily',
  // The site's robots.txt asks for five seconds between requests.
  minIntervalMs: 5000,
  staleAfterHours: 72,
  upstream: null,
  tiers: ['formal'],
  file: { url: 'https://math.mit.edu/~drew/' },
  license: {
    spdx: null,
    note: 'No license stated. Names, results, dates and links only',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://math.mit.edu/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'Andrew Sutherland, MIT',
  stores: ['title', 'family', 'challenge', 'result', 'updated', 'finished', 'commit', 'same_text'],
});
