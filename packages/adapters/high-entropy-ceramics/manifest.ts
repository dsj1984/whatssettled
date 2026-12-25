import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'high-entropy-ceramics',
  name: 'Ceramics trials (Divilov et al.)',
  homeUrl: 'https://doi.org/10.1038/s41586-023-06786-y',
  role: 'checker',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // One table of a finished paper, copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/high-entropy-ceramics/table', extensions: ['.csv'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Table 1 of the paper',
    checkedAt: '2026-12-25',
  },
  access: { termsUrl: null, robotsAllowed: true, checkedAt: '2026-12-25' },
  attribution: 'Divilov et al. (2024), doi:10.1038/s41586-023-06786-y',
  stores: ['deed', 'kind', 'metals', 'outcome', 'tried'],
});
