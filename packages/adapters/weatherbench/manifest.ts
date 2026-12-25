import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'weatherbench',
  name: 'WeatherBench, a test of weather forecasts',
  homeUrl: 'https://sites.research.google/gr/weatherbench/probabilistic-scores/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Scores for the forecasts of one finished year, copied once. Nothing needs to be kept up.
  file: { dir: 'packages/adapters/weatherbench/scores', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'No license is stated for the scores. Only numbers are stored',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://sites.research.google/gr/weatherbench/faq/',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution: 'WeatherBench, Google Research',
  stores: ['title', 'ai', 'physics', 'scores', 'year'],
});
