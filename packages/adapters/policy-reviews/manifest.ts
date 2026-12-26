import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'policy-reviews',
  name: 'Reviews of what works for climate, nature, schools and society',
  homeUrl: 'https://www.campbellcollaboration.org/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // The conclusions of finished reviews, copied once. Nothing needs to be kept up.
  file: { dir: 'packages/adapters/policy-reviews/results', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'A few of the reviews are under CC BY 3.0. Each page names and links its review',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://europepmc.org/Copyright',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution:
    'The authors of 105 reviews, 82 of them in Campbell Systematic Reviews, each named on its page',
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
    'studies',
    'subfield',
    'topic',
    'trials',
    'word',
  ],
});
