import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'lifespan-trials',
  name: 'Interventions Testing Program',
  homeUrl: 'https://phenome.jax.org/projects/ITP1',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 5_000,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // The address that /centers/ITP leads to. One page, and no link on it is followed.
  file: { url: 'https://phenome.jax.org/projects/ITP1' },
  license: {
    spdx: null,
    note: 'The people who contribute data waive their copyright, so that it may be reused for any purpose',
    checkedAt: '2027-01-02',
  },
  access: {
    termsUrl: 'https://phenome.jax.org/about/termsofuse',
    robotsAllowed: true,
    checkedAt: '2027-01-02',
  },
  attribution:
    'Interventions Testing Program of the US National Institute on Aging, in the Mouse Phenome Database of The Jackson Laboratory',
  stores: ['title', 'compound', 'tests'],
});
