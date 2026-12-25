import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'research-methods',
  name: 'Reviews of experiments on how research is done',
  homeUrl: 'https://doi.org/10.1002/14651858.MR000013.pub7',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // The results of finished reviews, copied once. Nothing needs to be kept up.
  file: { dir: 'packages/adapters/research-methods/results', extensions: ['.json'] },
  license: { spdx: 'CC-BY-4.0', note: null, checkedAt: '2026-12-25' },
  access: {
    termsUrl: 'https://doi.org/10.1002/14651858.MR000013.pub7',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution:
    'Parker et al. (2026) and Edwards et al. (2023), Cochrane Database of Systematic Reviews; Bruce et al. (2016), BMC Medicine',
  stores: [
    'title',
    'authors',
    'certainty',
    'doi',
    'effect',
    'finding',
    'participants',
    'published',
    'result',
    'review',
    'spread',
    'topic',
    'trials',
    'word',
  ],
});
