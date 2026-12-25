import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'high-entropy-carbides',
  name: 'Carbide trials (Sarker et al.)',
  homeUrl: 'https://doi.org/10.1038/s41467-018-07160-7',
  role: 'checker',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // One table of a finished paper, copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/high-entropy-carbides/table', extensions: ['.csv'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Table 1 of the paper',
    checkedAt: '2026-12-25',
  },
  access: { termsUrl: null, robotsAllowed: true, checkedAt: '2026-12-25' },
  attribution: 'Sarker et al. (2018), doi:10.1038/s41467-018-07160-7',
  stores: ['efa', 'formula', 'outcome'],
});
