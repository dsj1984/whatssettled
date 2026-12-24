import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'epoch',
  name: 'Epoch AI benchmark runs',
  homeUrl: 'https://epoch.ai/benchmarks',
  role: 'checker',
  kind: 'file',
  // A new source publishes nothing until it is promoted. See SPEC 4.2.
  state: 'shadow',
  cadence: 'daily',
  minIntervalMs: 3000,
  staleAfterHours: 72,
  upstream: null,
  tiers: ['computational'],
  // Epoch's own runs. Scores that it collected from others are in other files.
  file: { url: 'https://epoch.ai/data/benchmarks.csv' },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Stated in the README of the data download',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://epoch.ai/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'Epoch AI, “Capabilities & benchmarking”, epoch.ai/benchmarks',
  stores: ['model_key', 'runs', 'test', 'title'],
});
