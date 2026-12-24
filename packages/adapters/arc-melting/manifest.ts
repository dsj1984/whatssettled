import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'arc-melting',
  name: 'Arc-melting trials by Di Gianluca et al.',
  homeUrl: 'https://arxiv.org/abs/2611.09671',
  role: 'checker',
  kind: 'file',
  state: 'shadow',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // One table of a finished paper, copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/arc-melting/table', extensions: ['.csv'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Two tables of the paper, version 2',
    checkedAt: '2026-12-24',
  },
  access: { termsUrl: null, robotsAllowed: true, checkedAt: '2026-12-24' },
  attribution: 'Di Gianluca et al. (2026), arXiv:2611.09671',
  stores: ['formula', 'group', 'outcome', 'symmetry'],
});
