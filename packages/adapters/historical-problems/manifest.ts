import { defineManifest } from '@whatssettled/adapter-kit';

export const REPO = 'https://github.com/oliverzink/open-historical-problems';

export const manifest = defineManifest({
  id: 'historical-problems',
  name: 'Open Historical Problems',
  homeUrl: REPO,
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 1000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['interpretive'],
  file: {
    url: 'https://raw.githubusercontent.com/oliverzink/open-historical-problems/HEAD/PROBLEMS.md',
  },
  license: {
    spdx: 'MIT',
    note: 'Which problems it lists, how old they are and links. The questions are in our words',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: `${REPO}/blob/HEAD/LICENSE`,
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution: 'Open Historical Problems, by oliverzink',
  stores: ['title', 'era', 'status'],
});
