import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'alab-review',
  name: 'Review of the A-Lab results by Leeman et al.',
  homeUrl: 'https://doi.org/10.1103/PRXEnergy.3.011002',
  role: 'checker',
  kind: 'file',
  state: 'shadow',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // One table of a finished paper, copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/alab-review/table', extensions: ['.csv'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Table I of the paper, which looks at the results as first published',
    checkedAt: '2026-12-24',
  },
  access: { termsUrl: null, robotsAllowed: true, checkedAt: '2026-12-24' },
  attribution: 'Leeman et al., PRX Energy 3, 011002 (2024), doi.org/10.1103/PRXEnergy.3.011002',
  stores: ['entry', 'errors', 'formula'],
});
