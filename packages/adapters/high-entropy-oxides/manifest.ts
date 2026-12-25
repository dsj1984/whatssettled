import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'high-entropy-oxides',
  name: 'Oxide trials (Mancilla et al.)',
  homeUrl: 'https://arxiv.org/abs/2608.20596',
  role: 'checker',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // One table of a finished paper, copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/high-entropy-oxides/table', extensions: ['.csv'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Table I of the paper, version 1',
    checkedAt: '2026-12-25',
  },
  access: { termsUrl: null, robotsAllowed: true, checkedAt: '2026-12-25' },
  attribution: 'Mancilla et al. (2026), arXiv:2608.20596',
  stores: ['combustion', 'metals', 'solid_state', 'structure'],
});
