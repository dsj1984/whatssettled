import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'network-verification',
  name: 'Verification of Neural Networks Competition',
  homeUrl: 'https://sites.google.com/view/vnn2026',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // The results of 2026, copied once.
  file: { dir: 'packages/adapters/network-verification/benchmarks', extensions: ['.json'] },
  license: { spdx: 'MIT', note: null, checkedAt: '2026-12-26' },
  access: {
    termsUrl: 'https://github.com/VNN-COMP/vnncomp2026_results/blob/main/LICENSE',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'The organizers of VNN-COMP 2026. We counted the results',
  stores: ['title', 'about', 'subfield', 'holds', 'fails', 'undecided', 'note'],
});
