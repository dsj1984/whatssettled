import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'predicted-superconductors',
  name: 'Superconductor trials (Prakash et al.)',
  homeUrl: 'https://arxiv.org/abs/2509.25186',
  role: 'checker',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // One table of a finished paper, copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/predicted-superconductors/table', extensions: ['.csv'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Table I of the paper',
    checkedAt: '2026-12-25',
  },
  access: { termsUrl: null, robotsAllowed: true, checkedAt: '2026-12-25' },
  attribution: 'Prakash et al. (2025), arXiv:2509.25186',
  stores: ['formula', 'high', 'low', 'measured', 'outcome'],
});
