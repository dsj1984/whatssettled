import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'grammar-universals',
  name: 'Verkerk et al., a test of proposed rules of grammar',
  homeUrl: 'https://doi.org/10.1038/s41562-025-02325-z',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // The results of one finished study, copied once. Nothing needs to be kept up.
  file: { dir: 'packages/adapters/grammar-universals/results', extensions: ['.json'] },
  license: { spdx: 'CC-BY-4.0', note: null, checkedAt: '2026-12-25' },
  access: {
    termsUrl: 'https://doi.org/10.1038/s41562-025-02325-z',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution:
    'Verkerk et al., “Enduring constraints on grammar revealed by Bayesian spatiophylogenetic analyses”, Nature Human Behaviour, 2025',
  stores: [
    'title',
    'by',
    'changedTogether',
    'claim',
    'correlated',
    'doi',
    'languages',
    'published',
  ],
});
