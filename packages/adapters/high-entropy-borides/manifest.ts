import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'high-entropy-borides',
  name: 'Predicted borides (Moore et al.)',
  homeUrl: 'https://arxiv.org/abs/2606.30540',
  role: 'checker',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // A table of a finished paper, copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/high-entropy-borides/table', extensions: ['.csv'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Table I of the paper, version 1, and what its text says about four compounds',
    checkedAt: '2026-12-25',
  },
  access: { termsUrl: null, robotsAllowed: true, checkedAt: '2026-12-25' },
  attribution: 'Moore et al. (2026), arXiv:2606.30540',
  stores: ['efa', 'metals', 'outcome'],
});
