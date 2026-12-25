import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'fusion-gain',
  name: 'Wurzel and Hsu, a record of fusion experiments',
  homeUrl: 'https://doi.org/10.1063/5.0297357',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // The table of one finished paper, copied once. Nothing needs to be kept up.
  file: { dir: 'packages/adapters/fusion-gain/results', extensions: ['.json'] },
  license: { spdx: 'CC-BY-4.0', note: null, checkedAt: '2026-12-25' },
  access: {
    termsUrl: 'https://doi.org/10.1063/5.0297357',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution:
    'Wurzel and Hsu, “Continuing progress toward fusion energy breakeven and gain as measured against the Lawson criteria”, Physics of Plasmas, 2025',
  stores: ['title', 'date', 'experiment', 'first', 'gain', 'published'],
});
