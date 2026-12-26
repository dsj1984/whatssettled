import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'armed-conflicts',
  name: 'Uppsala Conflict Data Program',
  homeUrl: 'https://ucdp.uu.se',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/armed-conflicts/answers', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'CC BY 4.0, as its download page says. The questions and the short answers are ours',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://ucdp.uu.se/downloads/',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution:
    'UCDP Conflict Termination Dataset, version 4-2024, Uppsala Conflict Data Program. Kreutz, J. (2010), How and when armed conflicts end, Journal of Peace Research 47(2), https://doi.org/10.1177/0022343309353108. CC BY 4.0',
  stores: [
    'title',
    'agency',
    'agency_id',
    'decided',
    'details',
    'entry',
    'list',
    'quote',
    'subfield',
    'topic',
    'verdict',
    'word',
  ],
});
