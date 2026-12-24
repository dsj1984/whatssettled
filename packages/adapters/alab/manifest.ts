import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'alab',
  name: 'A-Lab, Berkeley',
  homeUrl: 'https://doi.org/10.1038/s41586-023-06734-w',
  role: 'claimant',
  kind: 'file',
  state: 'shadow',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // One table of a finished paper, copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/alab/table', extensions: ['.csv'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Supplementary Table 1 and Figure 2, as corrected on 2026-01-19',
    checkedAt: '2026-12-24',
  },
  access: { termsUrl: null, robotsAllowed: true, checkedAt: '2026-12-24' },
  attribution: 'Szymanski et al., Nature 624, 86 (2023), doi.org/10.1038/s41586-023-06734-w',
  stores: ['entry', 'formula', 'outcome'],
});
