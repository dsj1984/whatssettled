import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'safer-chemicals',
  name: 'Safer Chemical Ingredients List (US EPA)',
  homeUrl: 'https://www.epa.gov/saferchoice/safer-ingredients',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/safer-chemicals/lists', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'Public domain, as works of the United States government. The caveats are shortened',
    checkedAt: '2026-12-27',
  },
  access: {
    termsUrl: 'https://www.epa.gov/web-policies-and-procedures/epa-disclaimers',
    robotsAllowed: true,
    checkedAt: '2026-12-27',
  },
  attribution: 'US Environmental Protection Agency',
  stores: [
    'title',
    'base',
    'decided',
    'details',
    'group',
    'heading',
    'list',
    'lists',
    'note',
    'subfield',
    'word',
  ],
});
