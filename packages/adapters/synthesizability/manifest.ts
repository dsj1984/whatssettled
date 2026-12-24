import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'synthesizability',
  name: 'Synthesis trials by Prein et al.',
  homeUrl: 'https://arxiv.org/abs/2511.01790',
  role: 'checker',
  kind: 'file',
  state: 'shadow',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // One table of a finished paper, copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/synthesizability/table', extensions: ['.csv'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'The table in one figure of the paper, version 1',
    checkedAt: '2026-12-24',
  },
  access: { termsUrl: null, robotsAllowed: true, checkedAt: '2026-12-24' },
  attribution: 'Prein et al. (2025), arXiv:2511.01790',
  stores: ['comment', 'database', 'formed', 'formula'],
});
