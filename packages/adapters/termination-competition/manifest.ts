import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'termination-competition',
  name: 'Termination Competition',
  homeUrl: 'https://termination-portal.org/wiki/Termination_Competition_2025',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['formal'],
  // The results of 2025, copied once. A checked proof stays one.
  file: { dir: 'packages/adapters/termination-competition/collections', extensions: ['.json'] },
  license: { spdx: 'CC-BY-4.0', note: null, checkedAt: '2026-12-26' },
  access: {
    termsUrl: 'https://doi.org/10.5281/zenodo.17076326',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'Florian Frohn, results of the Termination Competition 2025. We counted them',
  stores: ['title', 'category', 'answers'],
});
