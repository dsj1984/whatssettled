import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'solar-cells',
  name: 'Solar cell efficiency tables',
  homeUrl: 'https://doi.org/10.1002/pip.3919',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Two finished papers of 2025 and 2026, copied once. A later version of the tables can replace them.
  file: { dir: 'packages/adapters/solar-cells/answers', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Numbers and names from two papers. The questions are ours',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://creativecommons.org/licenses/by/4.0/',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution:
    'The authors of the Solar Cell Efficiency Tables (Version 66) and of the Emerging Inorganic Solar Cell Efficiency Tables (Version 3)',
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
